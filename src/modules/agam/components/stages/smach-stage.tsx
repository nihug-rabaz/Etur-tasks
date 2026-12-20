"use client";

import { Award, Check, ClipboardCheck, Pencil, Scale, X } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import {
  CaseRow,
  CaseSectionHead,
  caseCardClass,
} from "@/modules/agam/components/case-file-kit";
import { PassFailBadge, PassFailPicker } from "@/modules/agam/components/pass-fail-picker";
import { agamFetch } from "@/modules/agam/lib/agam-fetch";
import { ScoringEngine } from "@/modules/agam/lib/scoring";
import {
  PROFESSIONAL_CRITERIA,
  SMACH_DECISIONS,
} from "@/modules/agam/lib/stages";
import { fieldClass, primaryButtonClass, secondaryButtonClass } from "@/modules/agam/lib/ui";
import type { AgamExamResult, AgamSmachDecision, AgamSmachEvaluation } from "@/modules/agam/types";
import { THRESHOLD_TESTS, attemptLabel } from "@/modules/agam/lib/stages";
import { examResultValue } from "@/modules/agam/lib/exam-results";

function averageScores(values: Array<number | null | undefined>): number | null {
  const nums = values.filter((value): value is number => typeof value === "number" && Number.isFinite(value));
  if (nums.length === 0) return null;
  return Math.round((nums.reduce((sum, value) => sum + value, 0) / nums.length) * 10) / 10;
}

type SmachDraft = {
  professionalScores: Record<string, number>;
  professionalFeedback: Record<string, string>;
  keyPoints: string;
  decision: AgamSmachDecision | "";
  decisionReasoning: string;
  passed: boolean | null;
};

function draftFrom(evaluation: AgamSmachEvaluation | undefined): SmachDraft {
  return {
    professionalScores: evaluation?.professional_scores ?? {},
    professionalFeedback: evaluation?.professional_feedback ?? {},
    keyPoints: evaluation?.key_points ?? "",
    decision: evaluation?.decision ?? "",
    decisionReasoning: evaluation?.decision_reasoning ?? "",
    passed: evaluation?.passed ?? null,
  };
}

function professionalAverageOf(scores: Record<string, number>): number | null {
  return averageScores(PROFESSIONAL_CRITERIA.map((criterion) => scores[criterion.key]));
}

function professionalScoreOf(scores: Record<string, number>): number | null {
  return ScoringEngine.calcAverageScore(
    scores,
    PROFESSIONAL_CRITERIA.map((criterion) => criterion.key),
  );
}

const subtleDividerClass =
  "ds-divider-b last:shadow-none";

export function SmachStage({
  candidateId,
  evaluations,
  currentUserId,
  canEvaluate,
  onSaved,
  formOnly = false,
  onClose,
  examResults,
}: {
  /** The four סמ״ח tests (מקראות, נשק, ריצה, שכיבות סמיכה) from the tests board, shown read-only. */
  examResults?: AgamExamResult[];
  candidateId: string;
  evaluations: AgamSmachEvaluation[];
  currentUserId: string;
  canEvaluate: boolean;
  onSaved: () => void;
  /** Opens straight into the editor without other evaluators (used in the candidate-file modal). */
  formOnly?: boolean;
  onClose?: () => void;
}) {
  const mine = evaluations.find((row) => row.evaluator_id === currentUserId);
  const others = evaluations.filter((row) => row.evaluator_id !== currentUserId);
  const [draft, setDraft] = useState<SmachDraft>(() => draftFrom(mine));
  const [editing, setEditing] = useState(formOnly);
  const [saving, setSaving] = useState(false);
  // Run + push-ups for the two סמ״ח tests (officers team, 2026-12-20) — attempts 3 and 4 in the tests board.
  const fitnessBefore = useMemo(() => {
    const byKey = new Map((examResults ?? []).map((row) => [row.test_key, examResultValue(row)]));
    return Object.fromEntries(SMACH_FITNESS_KEYS.map((key) => [key, byKey.get(key) ?? null])) as Record<string, string | null>;
  }, [examResults]);
  const [fitness, setFitness] = useState<Record<string, string>>(() =>
    Object.fromEntries(SMACH_FITNESS_KEYS.map((key) => [key, fitnessBefore[key] ?? ""])),
  );

  const update = <K extends keyof SmachDraft>(key: K, value: SmachDraft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  const startEdit = () => {
    setDraft(draftFrom(mine));
    setEditing(true);
  };

  const cancelEdit = () => {
    setDraft(draftFrom(mine));
    setEditing(false);
    onClose?.();
  };

  const onSave = async () => {
    if (draft.passed == null) {
      toast.error("נא לבחור עבר או לא עבר");
      return;
    }
    for (const key of SMACH_FITNESS_KEYS) {
      const value = (fitness[key] ?? "").trim();
      if (!value) continue;
      if (key.startsWith("fitness_run") && !/^\d{1,2}:\d{2}$/.test(value)) {
        toast.error("זמן ריצה בפורמט דקות:שניות, למשל 15:40");
        return;
      }
      if (key.startsWith("fitness_strength") && !/^\d{1,3}$/.test(value)) {
        toast.error("שכיבות סמיכה — מספר");
        return;
      }
    }
    setSaving(true);
    try {
      await agamFetch("/api/agam/smach", {
        method: "POST",
        body: JSON.stringify({
          candidateId,
          professionalScores: draft.professionalScores,
          professionalFeedback: draft.professionalFeedback,
          keyPoints: draft.keyPoints,
          decision: draft.decision || null,
          decisionReasoning: draft.decisionReasoning,
          passed: draft.passed,
        }),
      });
      const fitnessChanges = SMACH_FITNESS_KEYS.map((testKey) => ({ testKey, value: (fitness[testKey] ?? "").trim() || null }))
        .filter((row) => row.value !== (fitnessBefore[row.testKey] ?? null) && (row.value != null || fitnessBefore[row.testKey] != null));
      if (fitnessChanges.length > 0) {
        await agamFetch(`/api/agam/candidates/${candidateId}/exam-results`, {
          method: "PUT",
          body: JSON.stringify({ results: fitnessChanges }),
        });
      }
      toast.success("הערכת סמ״ח נשמרה");
      setEditing(false);
      onSaved();
      onClose?.();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "שמירה נכשלה");
    } finally {
      setSaving(false);
    }
  };

  const source = useMemo(() => (editing ? draft : draftFrom(mine)), [editing, draft, mine]);
  const professionalAverage = professionalAverageOf(source.professionalScores);

  return (
    <div className="space-y-4">
      {examResults && !formOnly ? <SmachTestsSummary results={examResults} /> : null}
      <section className={`${caseCardClass} flex flex-wrap items-center justify-between gap-4 px-5 py-4`}>
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent-primary/10 text-accent-primary">
            <ClipboardCheck size={20} />
          </span>
          <div>
            <h2 className="text-xl font-extrabold text-text-primary">הערכת סמ״ח</h2>
            <p className="text-xs text-text-muted">
              {editing ? "מצב עריכה — השינויים יישמרו רק בלחיצה על שמירה" : "ההערכה שלך כמעריך. כל מעריך ממלא הערכה נפרדת."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!editing ? (
            <>
              <ScoreChip label="ציון" value={professionalScoreOf(source.professionalScores)} suffix="/100" />
              <PassFailBadge value={mine?.passed} />
            </>
          ) : null}
          {canEvaluate && !editing ? (
            <button type="button" className={secondaryButtonClass} onClick={startEdit}>
              <Pencil size={14} />
              {mine ? "עריכה" : "מילוי הערכה"}
            </button>
          ) : null}
          {editing ? (
            <>
              <button type="button" className={primaryButtonClass} disabled={saving} onClick={() => void onSave()}>
                <Check size={15} />
                {saving ? "שומר…" : "שמירה"}
              </button>
              <button type="button" className={secondaryButtonClass} disabled={saving} onClick={cancelEdit}>
                <X size={15} />
                ביטול
              </button>
            </>
          ) : null}
        </div>
      </section>

      {editing ? (
        <section className={caseCardClass}>
          <CaseSectionHead icon={ClipboardCheck} title="כושר בסמ״ח" tone="emerald" />
          <div className="grid gap-4 p-4 sm:grid-cols-2">
            {[3, 4].map((attempt) => (
              <div key={attempt} className="space-y-2 rounded-xl bg-surface-2/60 p-3">
                <p className="text-sm font-extrabold text-text-primary">{attemptLabel(attempt)}</p>
                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1">
                    <span className="text-2xs font-semibold text-text-muted">ריצה (דק׳:שנ׳)</span>
                    <input
                      className={fieldClass}
                      dir="ltr"
                      inputMode="numeric"
                      placeholder="15:40"
                      value={fitness[`fitness_run_${attempt}`] ?? ""}
                      onChange={(event) => setFitness((current) => ({ ...current, [`fitness_run_${attempt}`]: event.target.value }))}
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-2xs font-semibold text-text-muted">שכיבות סמיכה</span>
                    <input
                      className={fieldClass}
                      dir="ltr"
                      inputMode="numeric"
                      placeholder="20"
                      value={fitness[`fitness_strength_${attempt}`] ?? ""}
                      onChange={(event) => setFitness((current) => ({ ...current, [`fitness_strength_${attempt}`]: event.target.value }))}
                    />
                  </label>
                </div>
              </div>
            ))}
            <p className="text-2xs text-text-muted sm:col-span-2">נשמר בלוח המבחנים של המועמד (כושר).</p>
          </div>
        </section>
      ) : null}
      {editing ? (
        <SmachEditor
          draft={draft}
          update={update}
          professionalAverage={professionalAverage}
        />
      ) : mine ? (
        <SmachEvaluationView evaluation={mine} />
      ) : (
        <section className={`${caseCardClass} px-6 py-10 text-center`}>
          <p className="text-sm font-bold text-text-primary">עדיין לא מילאת הערכת סמ״ח למועמד</p>
          <p className="mt-1 text-xs text-text-muted">
            {canEvaluate ? "לחצו על ״מילוי הערכה״ כדי להתחיל." : "צפייה בלבד."}
          </p>
        </section>
      )}

      {!formOnly && others.length > 0 ? (
        <div className="space-y-3 pt-2">
          <h3 className="text-sm font-bold text-text-secondary">הערכות מעריכים נוספים ({others.length})</h3>
          {others.map((row) => (
            <SmachReadOnlyCard key={row.id} evaluation={row} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function ScoreChip({ label, value, suffix }: { label: string; value: number | null; suffix?: string }) {
  if (value == null) return null;
  return (
    <span className="inline-flex items-baseline gap-1.5 rounded-full bg-surface-2 px-3 py-1 text-xs">
      <span className="font-semibold text-text-muted">{label}</span>
      <span className="font-extrabold tabular-nums text-text-primary" dir="ltr">
        {value}
        {suffix ? <span className="text-text-muted">{suffix}</span> : null}
      </span>
    </span>
  );
}

function PassPill({ value }: { value: boolean | null | undefined }) {
  if (value == null) return <span className="text-xs font-bold text-text-muted/60">לא סומן</span>;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-2xs font-extrabold ${
        value
          ? "bg-tone-success/12 text-tone-success-ink"
          : "bg-tone-danger/12 text-tone-danger-ink"
      }`}
    >
      {value ? <Check size={11} strokeWidth={3} /> : <X size={11} strokeWidth={3} />}
      {value ? "עבר" : "לא עבר"}
    </span>
  );
}

function ScoreDots({ value }: { value: number | null | undefined }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="flex gap-1" aria-hidden>
        {[1, 2, 3, 4, 5].map((dot) => (
          <span
            key={dot}
            className={`h-2 w-2 rounded-full ${value != null && dot <= value ? "bg-accent-primary" : "bg-surface-2"}`}
          />
        ))}
      </span>
      <span className="text-sm font-extrabold tabular-nums text-text-primary" dir="ltr">
        {value ?? "—"}
        <span className="text-text-muted">/5</span>
      </span>
    </span>
  );
}

function TextBlock({ label, text }: { label: string; text: string | null | undefined }) {
  return (
    <div className="py-2.5">
      <p className="text-sm font-semibold text-text-muted">{label}</p>
      <p
        className={`mt-1 whitespace-pre-wrap text-sm leading-relaxed ${
          text ? "font-semibold text-text-primary" : "text-text-muted/60"
        }`}
      >
        {text || "—"}
      </p>
    </div>
  );
}

/** Read-only body of a סמ״ח evaluation — used for the evaluator's own view and for other evaluators. */
const SMACH_FITNESS_KEYS = ["fitness_run_3", "fitness_strength_3", "fitness_run_4", "fitness_strength_4"] as const;

const SMACH_TEST_FAMILIES: Array<{ family: string; label: string }> = [
  { family: "mikraot_israel", label: "מקראות ישראל" },
  { family: "weapon_test", label: "נשק" },
  { family: "fitness_run", label: "ריצה" },
  { family: "fitness_strength", label: "שכיבות סמיכה" },
];

/** The four tests, every attempt, read-only — edited in the tests board ("מבחנים"). */
function SmachTestsSummary({ results }: { results: AgamExamResult[] }) {
  const byKey = new Map(results.map((row) => [row.test_key, row]));
  return (
    <section className={caseCardClass}>
      <CaseSectionHead icon={ClipboardCheck} title="מבחני סמ״ח" tone="sky" />
      <ul className="grid gap-2 p-4 sm:grid-cols-2">
        {SMACH_TEST_FAMILIES.map(({ family, label }) => {
          const attempts = THRESHOLD_TESTS.filter((test) => test.family === family).map((test) => ({
            key: test.key,
            value: examResultValue(byKey.get(test.key)),
            pass: byKey.get(test.key)?.pass ?? null,
          }));
          return (
            <li key={family} className="rounded-xl bg-surface-2/60 px-3 py-2.5">
              <p className="mb-1.5 text-sm font-extrabold text-text-primary">{label}</p>
              <div className="flex flex-wrap gap-1.5">
                {attempts.map((attempt, index) => (
                  <span
                    key={attempt.key}
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-bold tabular-nums ${
                      attempt.value == null
                        ? "bg-surface-1 text-text-muted"
                        : attempt.pass
                          ? "bg-tone-success/12 text-tone-success-ink"
                          : attempt.pass === false
                            ? "bg-tone-danger/12 text-tone-danger-ink"
                            : "bg-surface-1 text-text-primary"
                    }`}
                  >
                    <span className="text-2xs font-semibold opacity-70">{attemptLabel(index + 1)}</span>
                    <span dir="ltr">{attempt.value ?? "—"}</span>
                  </span>
                ))}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function SmachEvaluationView({ evaluation, compact = false }: { evaluation: AgamSmachEvaluation; compact?: boolean }) {
  const scores = evaluation.professional_scores ?? {};
  const feedback = evaluation.professional_feedback ?? {};

  return (
    <div className="grid gap-4">
      <section className={caseCardClass}>
        <CaseSectionHead icon={Award} title="הערכה מקצועית" tone="emerald" />
        <ul className={`px-4 py-1.5 ${compact ? "" : "grid gap-x-8 md:grid-cols-2"}`}>
          {PROFESSIONAL_CRITERIA.map((criterion) => (
            <li key={criterion.key} className={`py-2.5 ${subtleDividerClass}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-text-muted">{criterion.label}</span>
                <ScoreDots value={scores[criterion.key]} />
              </div>
              {feedback[criterion.key] ? (
                <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-text-secondary">
                  {feedback[criterion.key]}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <section className={caseCardClass}>
        <CaseSectionHead icon={Scale} title="סיכום והחלטה" tone="violet" />
        <div className={`grid gap-x-8 px-4 py-1.5 ${compact ? "" : "md:grid-cols-2"}`}>
          <dl>
            <CaseRow label="עבר / לא עבר">
              <dd>
                <PassPill value={evaluation.passed} />
              </dd>
            </CaseRow>
            <CaseRow label="המלצה" value={evaluation.decision ?? ""} />
            <CaseRow
              label="ציון ממוצע"
              value={evaluation.weighted_score ?? professionalScoreOf(scores) ?? ""}
              emphasis
            />
          </dl>
          <div>
            <TextBlock label="נימוק להחלטה" text={evaluation.decision_reasoning} />
            <TextBlock label="נקודות משמעותיות מתוך התהליך" text={evaluation.key_points} />
          </div>
        </div>
      </section>
    </div>
  );
}

function splitCriterionLabel(label: string): { title: string; hint: string | null } {
  const match = label.match(/^(.*?)\s*\((.*)\)\s*$/);
  return match ? { title: match[1], hint: match[2] } : { title: label, hint: null };
}

function SmachEditor({
  draft,
  update,
  professionalAverage,
}: {
  draft: SmachDraft;
  update: <K extends keyof SmachDraft>(key: K, value: SmachDraft[K]) => void;
  professionalAverage: number | null;
}) {
  const score = professionalScoreOf(draft.professionalScores);
  const scored = PROFESSIONAL_CRITERIA.filter((criterion) => draft.professionalScores[criterion.key] != null).length;

  return (
    <div className="space-y-4">
      <section className={caseCardClass}>
        <CaseSectionHead
          icon={Award}
          title="הערכה מקצועית"
          tone="emerald"
          action={
            <span className="rounded-full bg-surface-1/80 px-2 py-0.5 text-2xs font-bold tabular-nums text-text-muted">
              {scored}/{PROFESSIONAL_CRITERIA.length}
            </span>
          }
        />
        <ul className="grid gap-2.5 p-3 sm:p-4 md:grid-cols-2">
          {PROFESSIONAL_CRITERIA.map((criterion, index) => {
            const { title, hint } = splitCriterionLabel(criterion.label);
            const spansRow = index === PROFESSIONAL_CRITERIA.length - 1 && PROFESSIONAL_CRITERIA.length % 2 === 1;
            return (
              <li
                key={criterion.key}
                className={`space-y-2 rounded-2xl bg-surface-2/50 p-3 ${spansRow ? "md:col-span-2" : ""}`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-bold leading-snug text-text-primary">{title}</p>
                    {hint ? <p className="text-2xs leading-snug text-text-muted">{hint}</p> : null}
                  </div>
                  <Segmented
                    value={draft.professionalScores[criterion.key]?.toString() ?? null}
                    options={[1, 2, 3, 4, 5].map((value) => ({ value: String(value), label: String(value) }))}
                    onChange={(value) =>
                      update("professionalScores", { ...draft.professionalScores, [criterion.key]: Number(value) })
                    }
                    square
                  />
                </div>
                <textarea
                  className={`${fieldClass} min-h-[2.5rem] resize-y py-2 text-sm`}
                  rows={1}
                  placeholder="התרשמות מילולית (לא חובה)"
                  value={draft.professionalFeedback[criterion.key] ?? ""}
                  onChange={(event) =>
                    update("professionalFeedback", { ...draft.professionalFeedback, [criterion.key]: event.target.value })
                  }
                />
              </li>
            );
          })}
        </ul>
      </section>

      <section className={caseCardClass}>
        <CaseSectionHead icon={Scale} title="סיכום והחלטה" tone="violet" />
        <div className="space-y-4 p-3 sm:p-4">
          <div className="grid gap-4 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto] md:items-end">
            <PassFailPicker value={draft.passed} onChange={(value) => update("passed", value)} label="עבר / לא עבר" />
            <EditorField label="המלצה">
              <div className="flex flex-wrap gap-1.5">
                {SMACH_DECISIONS.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={`h-12 flex-1 whitespace-nowrap rounded-2xl px-3 text-xs font-bold transition ${
                      draft.decision === item
                        ? "bg-accent-primary text-white"
                        : "bg-surface-2 text-text-secondary hover:text-text-primary"
                    }`}
                    onClick={() => update("decision", item)}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </EditorField>
            <div className="flex h-12 items-center gap-3 rounded-2xl bg-accent-primary/10 px-4 md:min-w-[9.5rem]">
              <div className="min-w-0 flex-1">
                <p className="text-2xs font-bold text-text-muted">ציון ממוצע</p>
                <p className="truncate text-2xs text-text-muted">
                  {professionalAverage != null ? `ממוצע ${professionalAverage}/5` : "מחושב אוטומטית"}
                </p>
              </div>
              <p className="text-2xl font-extrabold tabular-nums text-accent-primary" dir="ltr">
                {score ?? "—"}
              </p>
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <EditorField label="נימוק להחלטה">
              <textarea
                className={fieldClass}
                rows={3}
                placeholder="נימוק מפורט להחלטה…"
                value={draft.decisionReasoning}
                onChange={(event) => update("decisionReasoning", event.target.value)}
              />
            </EditorField>
            <EditorField label="נקודות משמעותיות מתוך התהליך">
              <textarea
                className={fieldClass}
                rows={3}
                placeholder="ריכוז הנקודות המרכזיות שעלו במהלך הסמ״ח…"
                value={draft.keyPoints}
                onChange={(event) => update("keyPoints", event.target.value)}
              />
            </EditorField>
          </div>
        </div>
      </section>
    </div>
  );
}

function EditorField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <p className="text-2xs font-semibold text-text-muted">{label}</p>
      {children}
    </div>
  );
}

function Segmented({
  value,
  options,
  onChange,
  square = false,
}: {
  value: string | null;
  options: Array<{ value: string; label: string; activeClass?: string }>;
  onChange: (value: string) => void;
  square?: boolean;
}) {
  return (
    <span className="inline-flex gap-0.5 rounded-full bg-surface-2 p-0.5">
      {options.map((option) => {
        const active = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            className={`h-8 rounded-full text-xs font-extrabold tabular-nums transition ${square ? "w-8" : "px-3.5"} ${
              active
                ? (option.activeClass ?? "bg-accent-primary text-white") + " shadow-sm"
                : "text-text-secondary hover:bg-surface-1 hover:text-text-primary"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </span>
  );
}

export function SmachReadOnlyCard({ evaluation }: { evaluation: AgamSmachEvaluation }) {
  return (
    <article className="space-y-3 rounded-2xl bg-surface-2/50 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div>
          <p className="text-sm font-extrabold text-text-primary">{evaluation.evaluator_name ?? "מעריך"}</p>
          <p className="text-2xs text-text-muted">{new Date(evaluation.created_at).toLocaleDateString("he-IL")}</p>
        </div>
        <div className="flex items-center gap-2">
          <ScoreChip
            label="ציון"
            value={evaluation.weighted_score ?? professionalScoreOf(evaluation.professional_scores ?? {})}
            suffix="/100"
          />
          <PassFailBadge value={evaluation.passed} />
        </div>
      </div>
      <SmachEvaluationView evaluation={evaluation} compact />
    </article>
  );
}
