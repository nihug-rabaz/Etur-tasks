import { BaseService } from "@/services/base.service";
import {
  DOC_TYPES,
  documentMatchesType,
  isSportsResultsDocument,
  requiredDocuments,
  SPORTS_RESULTS_DOC_TYPE,
  isRequiredDocumentOpen,
} from "@/modules/agam/lib/document-types";
import { documentDownloadHref } from "@/modules/agam/lib/document-download";
import { groupQuestionsBySection } from "@/modules/agam/lib/questions";
import {
  isLegacySmachScores,
  PROFESSIONAL_CRITERIA,
  SMACH_METRICS,
  STATUS_LABELS,
  THRESHOLD_TESTS,
  computeThresholdPass,
} from "@/modules/agam/lib/stages";
import { AgamCandidateService } from "@/modules/agam/services/candidate.service";
import { AgamDayEvaluationService, AgamCriterionService } from "@/modules/agam/services/evaluation.service";
import { AgamDocumentService } from "@/modules/agam/services/document.service";
import { AgamInterviewService } from "@/modules/agam/services/interview.service";
import { AgamPrepDayService } from "@/modules/agam/services/prep-day.service";
import { AgamQuestionService } from "@/modules/agam/services/question.service";
import { AgamSmachService } from "@/modules/agam/services/smach.service";
import { AgamExamResultService } from "@/modules/agam/services/exam-result.service";
import { examResultValue } from "@/modules/agam/lib/exam-results";
import {
  AgamCandidateExamService,
  type CandidateExamBoardItem,
} from "@/modules/agam/services/candidate-exam.service";
import type { AgamCandidate, AgamCycle, AgamDocument, AgamExamResult, AgamQuestion, AgamTimelineEventItem } from "@/modules/agam/types";
import { AgamCycleService } from "@/modules/agam/services/cycle.service";
import { AgamTimelineEventService } from "@/modules/agam/services/timeline-event.service";
import { buildCycleTimelineEvents } from "@/modules/agam/lib/cycle-schedule";
import { candidateGaps } from "@/modules/agam/lib/gaps";
import { AgamChecklistService } from "@/modules/agam/services/checklist.service";
import { openBahad1ChecklistItems } from "@/modules/agam/lib/bahad1-checklist";
import { scheduleDayKey } from "@/lib/dates/schedule-range";

/** One scored area with the evaluator's written note (only what the candidate may see). */
export type CandidateFeedbackItem = {
  key: string;
  label: string;
  score: number | null;
  feedback: string | null;
};

export type CandidateFeedback = {
  selectionDay: {
    evaluations: Array<{
      id: string;
      evaluator_name: string | null;
      date: string;
      passed: boolean | null;
      final_score: number | null;
      weighted_score: number | null;
      criteria: CandidateFeedbackItem[];
      final_feedback: string | null;
    }>;
    interviews: Array<{
      id: string;
      evaluator_name: string | null;
      date: string;
      recommendation: string | null;
      assessment: string | null;
      notes: Array<{ section: string; items: Array<{ label: string; text: string }> }>;
    }>;
  };
  prepDay: Array<{
    id: string;
    evaluator_name: string | null;
    date: string;
    passed: boolean | null;
    average: number | null;
    items: CandidateFeedbackItem[];
    general_impression: string | null;
  }>;
};

export type CandidateMePayload = {
  candidate: {
    id: string;
    full_name: string;
    personal_number: string;
    phone: string | null;
    email: string | null;
    cycle_name: string | null;
    status: string;
    status_label: string;
  };
  stages: Awaited<ReturnType<AgamCandidateService["getTrackProgress"]>>;
  /** The cycle's timeline, the same one managers see (read-only for the candidate). */
  timeline: { cycle: AgamCycle | null; events: AgamTimelineEventItem[] };
  /** Gaps on the candidate's file — what still blocks him (also shown to managers). */
  gaps: string[];
  /** Bahad 1 checklist items open for this cycle today, with the candidate's own ticks. */
  checklist: Array<{ id: string; label: string; done: boolean }>;
  currentStage: Awaited<ReturnType<AgamCandidateService["getTrackProgress"]>>[number] | null;
  personalDetails: Array<{
    section: string;
    fields: Array<{ key: string; label: string; value: string }>;
  }>;
  feedback: CandidateFeedback;
  scores: {
    smach: Array<{
      evaluator_name: string | null;
      weighted_score: number | null;
      passed: boolean | null;
      decision: string | null;
      professional: Array<{ key: string; label: string; value: number | null }>;
    }>;
    tests: Array<{ key: string; label: string; value: string | null; pass: boolean | null; group: "tests" | "fitness" }>;
  };
  sportsResults: Array<{
    id: string;
    name: string;
    href: string;
    created_at: string;
  }>;
  documents: {
    required: Array<{
      key: string;
      type: string;
      reason: string;
      uploaded: boolean;
      approved: boolean;
      documentId: string | null;
      documentName: string | null;
    }>;
    uploaded: Array<{
      id: string;
      name: string;
      document_type: string | null;
      approved: boolean;
      created_at: string;
    }>;
    docTypes: string[];
  };
  knowledgeExams: CandidateExamBoardItem[];
};

export class AgamCandidateMeService extends BaseService {
  private readonly candidates = new AgamCandidateService();
  private readonly questions = new AgamQuestionService();
  private readonly dayEvals = new AgamDayEvaluationService();
  private readonly criteria = new AgamCriterionService();
  private readonly interviews = new AgamInterviewService();
  private readonly prepDays = new AgamPrepDayService();
  private readonly smach = new AgamSmachService();
  private readonly examResults = new AgamExamResultService();
  private readonly documents = new AgamDocumentService();
  private readonly exams = new AgamCandidateExamService();

  public async resolveForUser(userId: string, email: string | null | undefined): Promise<AgamCandidate | null> {
    let candidate = await this.candidates.findByLinkedUser(userId);
    if (!candidate && email) {
      candidate = await this.candidates.findByEmail(email);
      if (candidate && !candidate.linked_user_id) {
        await this.candidates.setLinkedUser(candidate.id, userId);
        candidate = { ...candidate, linked_user_id: userId };
      }
    }
    if (!candidate || candidate.archived) return null;
    if (candidate.linked_user_id && candidate.linked_user_id !== userId) return null;
    return candidate;
  }

  private async loadTimeline(cycleId: string | null): Promise<CandidateMePayload["timeline"]> {
    if (!cycleId) return { cycle: null, events: [] };
    try {
      const cycle = await new AgamCycleService().getById(cycleId);
      if (!cycle) return { cycle: null, events: [] };
      const extra = await new AgamTimelineEventService().listForCycle(cycle.id);
      return { cycle, events: buildCycleTimelineEvents(cycle, extra) };
    } catch {
      return { cycle: null, events: [] };
    }
  }

  public async buildPayload(candidate: AgamCandidate): Promise<CandidateMePayload> {
    const [
      stages,
      questions,
      dayEvaluations,
      criteria,
      interviews,
      prepDays,
      smach,
      documents,
      knowledgeExams,
      examResults,
      allQuestions,
    ] =
      await Promise.all([
        this.candidates.getTrackProgress(candidate.id),
        this.questions.listActive("pre_screening", { includeStaffOnly: false }),
        this.dayEvals.listByCandidate(candidate.id),
        this.criteria.listActive(),
        this.interviews.listByCandidate(candidate.id),
        this.prepDays.listByCandidate(candidate.id),
        this.smach.listByCandidate(candidate.id),
        this.documents.listByCandidate(candidate.id),
        this.exams.buildBoard(candidate),
        this.examResults.listByCandidate(candidate.id),
        this.questions.listAll(),
      ]);
    const [timeline, checklistConfig] = await Promise.all([
      this.loadTimeline(candidate.cycle_id),
      new AgamChecklistService().getConfig().catch(() => []),
    ]);
    const ticks = (candidate.pre_bahad1_checklist ?? {}) as Record<string, boolean>;
    const checklist = openBahad1ChecklistItems(
      checklistConfig,
      (timeline.cycle?.schedule ?? null) as Record<string, string | null> | null,
      scheduleDayKey(new Date()),
    ).map((item) => ({ id: item.id, label: item.label, done: Boolean(ticks[item.id]) }));

    const questionnaire = (candidate.questionnaire_data ?? {}) as Record<string, unknown>;

    return {
      candidate: {
        id: candidate.id,
        full_name: candidate.full_name,
        personal_number: candidate.personal_number,
        phone: candidate.phone,
        email: candidate.email,
        cycle_name: candidate.cycle_name ?? null,
        status: candidate.status,
        status_label: STATUS_LABELS[candidate.status] ?? candidate.status,
      },
      stages,
      timeline,
      gaps: candidateGaps(candidate),
      checklist,
      currentStage: stages.find((stage) => stage.state === "current") ?? null,
      personalDetails: this.personalDetails(questions, questionnaire, candidate),
      feedback: this.buildFeedback({
        dayEvaluations,
        criteria,
        interviews,
        prepDays,
        interviewQuestions: allQuestions.filter((row) => row.question_type === "interview"),
      }),
      scores: {
        smach: smach.map((row) => ({
          evaluator_name: row.evaluator_name,
          weighted_score: row.weighted_score,
          passed: row.passed,
          decision: row.decision,
            // Old evaluations: the 1–5 criteria; new ones: the summary table (מטווח is pass/fail, left out here).
            professional: (isLegacySmachScores(row.professional_scores)
              ? PROFESSIONAL_CRITERIA
              : SMACH_METRICS.filter((metric) => !metric.passFail)
            ).map((criterion) => ({
              key: criterion.key,
              label: criterion.label,
              value: row.professional_scores?.[criterion.key] ?? null,
            })),
          })),
        tests: this.aggregateTests(examResults, prepDays),
      },
      sportsResults: documents.filter(isSportsResultsDocument).map((document) => ({
        id: document.id,
        name: document.name,
        href: documentDownloadHref(document.id),
        created_at: document.created_at,
      })),
      documents: this.documentsPayload(candidate, documents, (timeline.cycle?.schedule ?? null) as Record<string, string | null> | null),
      knowledgeExams,
    };
  }

  private buildFeedback(input: {
    dayEvaluations: Awaited<ReturnType<AgamDayEvaluationService["listByCandidate"]>>;
    criteria: Awaited<ReturnType<AgamCriterionService["listActive"]>>;
    interviews: Awaited<ReturnType<AgamInterviewService["listByCandidate"]>>;
    prepDays: Awaited<ReturnType<AgamPrepDayService["listByCandidate"]>>;
    interviewQuestions: AgamQuestion[];
  }): CandidateFeedback {
    const text = (value: unknown): string | null => {
      if (typeof value !== "string") return null;
      const trimmed = value.trim();
      return trimmed ? trimmed : null;
    };
    const num = (value: unknown): number | null =>
      typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;
    const byNewest = <T extends { created_at: string }>(rows: T[]) =>
      [...rows].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    const evaluations = byNewest(input.dayEvaluations)
      .map((row) => {
        const scores = row.scores_data ?? {};
        const notes = row.feedback_data ?? {};
        const criteria = input.criteria
          .map((criterion) => ({
            key: criterion.key,
            label: criterion.name,
            score: num(scores[criterion.key]),
            feedback: text(notes[criterion.key]),
          }))
          .filter((item) => item.score != null || item.feedback != null);
        return {
          id: row.id,
          evaluator_name: row.evaluator_name,
          date: row.created_at,
          passed: row.passed,
          final_score: num(row.final_score),
          weighted_score: num(row.weighted_score),
          criteria,
          final_feedback: text(row.final_feedback),
        };
      })
      .filter((row) => row.final_score != null || row.criteria.length > 0 || row.final_feedback != null);

    const questionByKey = new Map(
      input.interviewQuestions.filter((row) => !row.is_staff_only).map((row) => [row.field_key, row]),
    );
    const interviews = byNewest(input.interviews)
      .map((row) => {
        const sections = new Map<number, { section: string; items: Array<{ label: string; text: string; order: number }> }>();
        for (const [key, raw] of Object.entries(row.interview_data ?? {})) {
          const question = questionByKey.get(key);
          const value = text(raw);
          if (!question || !value) continue;
          const bucket = sections.get(question.section_number) ?? {
            section: question.section_name ?? "ראיון",
            items: [],
          };
          bucket.items.push({ label: question.question_text, text: value, order: question.sort_order });
          sections.set(question.section_number, bucket);
        }
        const notes = [...sections.entries()]
          .sort(([a], [b]) => a - b)
          .map(([, bucket]) => ({
            section: bucket.section,
            items: bucket.items.sort((a, b) => a.order - b.order).map(({ label, text: value }) => ({ label, text: value })),
          }));
        return {
          id: row.id,
          evaluator_name: row.evaluator_name,
          date: row.created_at,
          recommendation: row.recommendation ?? null,
          assessment: text(row.evaluator_assessment),
          notes,
        };
      })
      .filter((row) => row.assessment != null || row.notes.length > 0);

    const prepDay = byNewest(input.prepDays)
      .map((row) => {
        const items: CandidateFeedbackItem[] = [
          { key: "mikra", label: "מקראות ישראל", score: num(row.mikra_score), feedback: null },
          { key: "weapon", label: "מבחן נשק", score: num(row.weapon_score ?? null), feedback: null },
          {
            key: "conversation",
            label: "העברת שיחה",
            score: num(row.conversation_score),
            feedback: text(row.conversation_feedback),
          },
          {
            key: "social_dynamics",
            label: "דינמיקות חברתיות",
            score: num(row.social_dynamics_score),
            feedback: text(row.social_dynamics_feedback),
          },
        ].filter((item) => item.score != null || item.feedback != null);
        const scored = items.map((item) => item.score).filter((value): value is number => value != null);
        return {
          id: row.id,
          evaluator_name: row.evaluator_name,
          date: row.created_at,
          passed: row.passed,
          average: scored.length > 0 ? Math.round(scored.reduce((sum, value) => sum + value, 0) / scored.length) : null,
          items,
          general_impression: text(row.general_impression),
        };
      })
      .filter((row) => row.items.length > 0 || row.general_impression != null);

    return { selectionDay: { evaluations, interviews }, prepDay };
  }

  private personalDetails(
    questions: AgamQuestion[],
    questionnaire: Record<string, unknown>,
    candidate: AgamCandidate,
  ) {
    const sections = groupQuestionsBySection(questions.filter((row) => row.is_active && !row.is_staff_only));
    const built = sections.map(([, section]) => ({
      section: section.name,
      fields: section.items
        .map((question) => {
          const raw = questionnaire[question.field_key];
          const value =
            raw == null || raw === ""
              ? question.field_key === "full_name"
                ? candidate.full_name
                : question.field_key === "personal_number"
                  ? candidate.personal_number
                  : question.field_key === "phone"
                    ? candidate.phone ?? ""
                    : question.field_key === "civilian_email"
                      ? candidate.email ?? ""
                      : ""
              : String(raw);
          return { key: question.field_key, label: question.question_text, value };
        })
        .filter((field) => field.value.trim() !== ""),
    }));
    return built.filter((section) => section.fields.length > 0);
  }

  private aggregateTests(
    examResults: AgamExamResult[],
    prepDays: Awaited<ReturnType<AgamPrepDayService["listByCandidate"]>>,
  ): CandidateMePayload["scores"]["tests"] {
    const resultByKey = new Map(examResults.map((result) => [result.test_key, result]));
    const prepMikra =
      [...prepDays]
        .sort((a, b) => new Date(b.updated_at ?? b.created_at).getTime() - new Date(a.updated_at ?? a.created_at).getTime())
        .find((row) => row.mikra_score != null)?.mikra_score ?? null;
    // The prep day's weapon test counts as the first weapon attempt, like מקראות (bug fix 2026-12-18).
    const prepWeapon =
      [...prepDays]
        .sort((a, b) => new Date(b.updated_at ?? b.created_at).getTime() - new Date(a.updated_at ?? a.created_at).getTime())
        .find((row) => row.weapon_score != null)?.weapon_score ?? null;

    return THRESHOLD_TESTS.map((test) => {
      const result = resultByKey.get(test.key);
      let value = examResultValue(result);
      let pass = result?.pass ?? null;
      if (test.key === "mikraot_israel_1" && value == null && prepMikra != null) {
        value = String(prepMikra);
        pass = computeThresholdPass(test.key, { score: prepMikra });
      }
      if (test.key === "weapon_test_1" && value == null && prepWeapon != null) {
        value = String(prepWeapon);
        pass = computeThresholdPass(test.key, { score: prepWeapon });
      }
      const group: "tests" | "fitness" =
        test.family === "fitness_run" || test.family === "fitness_strength" ? "fitness" : "tests";
      return { key: test.key, label: test.label, value, pass, group };
    });
  }

  private documentsPayload(
    candidate: AgamCandidate,
    documents: AgamDocument[],
    schedule: Record<string, string | null | undefined> | null = null,
  ) {
    const paperwork = documents.filter((document) => !isSportsResultsDocument(document));
    const today = scheduleDayKey(new Date());
    // Candidates are asked only for documents whose milestone has arrived (an uploaded one always shows).
    const required = requiredDocuments(candidate)
      .filter((doc) => isRequiredDocumentOpen(doc, schedule, today) || paperwork.some((document) => documentMatchesType(document, doc.type)))
      .map((doc) => {
      const file = paperwork.find((document) => documentMatchesType(document, doc.type)) ?? null;
      return {
        key: doc.key,
        type: doc.type,
        reason: doc.reason,
        uploaded: Boolean(file),
        approved: Boolean(file?.approved_at),
        documentId: file?.id ?? null,
        documentName: file?.name ?? null,
      };
    });
    return {
      required,
      uploaded: paperwork.map((document) => ({
        id: document.id,
        name: document.name,
        // An extra document shows the name the candidate gave it.
        document_type: document.document_type === "מסמך אחר" && document.notes ? document.notes : document.document_type,
        approved: Boolean(document.approved_at),
        created_at: document.created_at,
      })),
      docTypes: DOC_TYPES.filter((type) => type !== SPORTS_RESULTS_DOC_TYPE),
    };
  }
}
