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
  isLegacySmachScores,
  PROFESSIONAL_CRITERIA,
  SMACH_DECISIONS,
  SMACH_METRICS,
  smachWeightedScore,
  type SmachMetric,
} from "@/modules/agam/lib/stages";
import { fieldClass, primaryButtonClass, secondaryButtonClass } from "@/modules/agam/lib/ui";
import type { AgamExamResult, AgamSmachDecision, AgamSmachEvaluation } from "@/modules/agam/types";
import { THRESHOLD_TESTS, attemptLabel } from "@/modules/agam/lib/stages";
import { examResultValue } from "@/modules/agam/lib/exam-results";

type SmachDraft = {
  professionalScores: Record<string, number>;
  professionalFeedback: Record<string, string>;
  keyPoints: string;
  decision: AgamSmachDecision | "";
  decisionReasoning: string;
  passed: boolean | null;
};

function draftFrom(evaluation: AgamSmachEvaluation | undefined): SmachDraft {
  // An evaluation from the old 1–5 form starts the new table empty (saving replaces the old scores).
  const legacy = isLegacySmachScores(evaluation?.professional_scores);
  return {
    professionalScores: legacy ? {} : (evaluation?.professional_scores ?? {}),
    professionalFeedback: legacy ? {} : (evaluation?.professional_feedback ?? {}),
    keyPoints: evaluation?.key_points ?? "",
    decision: evaluation?.decision ?? "",
    decisionReasoning: evaluation?.decision_reasoning ?? "",
    passed: evaluation?.passed ?? null,
  };
}

function professionalScoreOf(scores: Record<string, number>): number | null {
  if (!isLegacySmachScores(scores)) return smachWeightedScore(scores);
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
    const badScore = SMACH_METRICS.find((metric) => {
      const value = draft.professionalScores[metric.key];
      return value != null && (!Number.isFinite(value) || value < 0 || value > 100);
    });
    if (badScore) {
      toast.error(`ציון ב״${badScore.label}״ — מספר בין 0 ל־100`);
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
  const legacyMine = isLegacySmachScores(mine?.professional_scores);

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
        <SmachEditor draft={draft} update={update} examResults={examResults} replacingLegacy={legacyMine} />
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

function weightLabel(metric: SmachMetric): string {
  return metric.passFail ? "עבר / לא עבר" : `${metric.weight}%`;
}

function ScoreOutOf100({ value }: { value: number | null | undefined }) {
  return (
    <span className="text-sm font-extrabold tabular-nums text-text-primary" dir="ltr">
      {value ?? "—"}
      <span className="text-text-muted">/100</span>
    </span>
  );
}

function SmachEvaluationView({ evaluation, compact = false }: { evaluation: AgamSmachEvaluation; compact?: boolean }) {
  const scores = evaluation.professional_scores ?? {};
  const feedback = evaluation.professional_feedback ?? {};
  const legacy = isLegacySmachScores(scores);

  return (
    <div className="grid gap-4">
      <section className={caseCardClass}>
        <CaseSectionHead icon={Award} title={legacy ? "הערכה מקצועית (טופס קודם)" : "טבלת הערכה"} tone="emerald" />
        <ul className={`px-4 py-1.5 ${compact ? "" : "grid gap-x-8 md:grid-cols-2"}`}>
          {legacy
            ? PROFESSIONAL_CRITERIA.map((criterion) => (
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
              ))
            : SMACH_METRICS.map((metric) => {
                const value = scores[metric.key];
                return (
                  <li key={metric.key} className={`py-2.5 ${subtleDividerClass}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-text-muted">
                        {metric.label}
                        <span className="ms-1.5 text-2xs font-bold text-text-muted/70">{weightLabel(metric)}</span>
                      </span>
                      {metric.passFail ? <PassPill value={value == null ? null : value === 1} /> : <ScoreOutOf100 value={value} />}
                    </div>
                    {feedback[metric.key] ? (
                      <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-text-secondary">
                        {feedback[metric.key]}
                      </p>
                    ) : null}
                  </li>
                );
              })}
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
            <CaseRow label="החלטה" value={evaluation.decision ?? ""} />
            <CaseRow
              label={legacy ? "ציון ממוצע" : "ציון משוקלל"}
              value={evaluation.weighted_score ?? professionalScoreOf(scores) ?? ""}
              emphasis
            />
          </dl>
          <div>
            <TextBlock label="הסיבות להחלטה" text={evaluation.decision_reasoning} />
            <TextBlock label="הערות" text={evaluation.key_points} />
          </div>
        </div>
      </section>
    </div>
  );
}

/** Where the tests board already has the סמ״ח attempts (3, 4) of a metric — shown as a hint next to it. */
const SMACH_BOARD_KEYS: Record<string, string[]> = {
  mikraot: ["mikraot_israel_3", "mikraot_israel_4"],
  fitness_pushups: ["fitness_strength_3", "fitness_strength_4"],
  fitness_run: ["fitness_run_3", "fitness_run_4"],
};

function SmachEditor({
  draft,
  update,
  examResults,
  replacingLegacy,
}: {
  draft: SmachDraft;
  update: <K extends keyof SmachDraft>(key: K, value: SmachDraft[K]) => void;
  examResults?: AgamExamResult[];
  replacingLegacy: boolean;
}) {
  const score = smachWeightedScore(draft.professionalScores);
  const scored = SMACH_METRICS.filter((metric) => draft.professionalScores[metric.key] != null).length;
  const byKey = useMemo(() => new Map((examResults ?? []).map((row) => [row.test_key, row])), [examResults]);
  // Raw text per score so "12." or an empty field can be typed; the draft keeps the number.
  const [raw, setRaw] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      Object.entries(draft.professionalScores).map(([key, value]) => [key, String(value)]),
    ),
  );

  const setScore = (key: string, text: string) => {
    setRaw((current) => ({ ...current, [key]: text }));
    const next = { ...draft.professionalScores };
    if (text.trim() === "") delete next[key];
    else next[key] = Number(text.trim());
    update("professionalScores", next);
  };

  const setPassFail = (key: string, value: string) => {
    update("professionalScores", { ...draft.professionalScores, [key]: value === "pass" ? 1 : 0 });
  };

  const boardHint = (key: string): string | null => {
    const parts = (SMACH_BOARD_KEYS[key] ?? [])
      .map((testKey, index) => {
        const value = examResultValue(byKey.get(testKey));
        return value ? `${attemptLabel(index + 3)}: ${value}` : null;
      })
      .filter(Boolean);
    return parts.length > 0 ? `בלוח המבחנים — ${parts.join(" · ")}` : null;
  };

  return (
    <div className="space-y-4">
      {replacingLegacy ? (
        <p className="rounded-2xl bg-tone-warning/10 px-4 py-3 text-xs font-semibold text-tone-warning-ink">
          ההערכה שלך מולאה בטופס הקודם (1–5). שמירה תחליף אותה בטבלת ההערכה החדשה.
        </p>
      ) : null}
      <section className={caseCardClass}>
        <CaseSectionHead
          icon={Award}
          title="טבלת הערכה"
          tone="emerald"
          action={
            <span className="rounded-full bg-surface-1/80 px-2 py-0.5 text-2xs font-bold tabular-nums text-text-muted">
              {scored}/{SMACH_METRICS.length}
            </span>
          }
        />
        <ul className="grid gap-2.5 p-3 sm:p-4 md:grid-cols-2">
          {SMACH_METRICS.map((metric) => {
            const value = draft.professionalScores[metric.key];
            const hint = boardHint(metric.key);
            return (
              <li key={metric.key} className="space-y-2 rounded-2xl bg-surface-2/50 p-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-bold leading-snug text-text-primary">{metric.label}</p>
                    <p className="text-2xs leading-snug text-text-muted">
                      {metric.passFail ? "עבר / לא עבר — לא נכנס לציון" : `${metric.weight}% מהציון הסופי`}
                    </p>
                  </div>
                  {metric.passFail ? (
                    <Segmented
                      value={value == null ? null : value === 1 ? "pass" : "fail"}
                      options={[
                        { value: "pass", label: "עבר", activeClass: "bg-tone-success text-white" },
                        { value: "fail", label: "לא עבר", activeClass: "bg-tone-danger text-white" },
                      ]}
                      onChange={(next) => setPassFail(metric.key, next)}
                    />
                  ) : (
                    <input
                      className={`${fieldClass} !w-24 shrink-0 text-center tabular-nums`}
                      dir="ltr"
                      inputMode="decimal"
                      placeholder="0–100"
                      aria-label={`ציון ${metric.label}`}
                      value={raw[metric.key] ?? (value != null ? String(value) : "")}
                      onChange={(event) => setScore(metric.key, event.target.value)}
                    />
                  )}
                </div>
                {hint ? <p className="text-2xs font-semibold text-text-muted">{hint}</p> : null}
                <textarea
                  className={`${fieldClass} min-h-[2.5rem] resize-y py-2 text-sm`}
                  rows={1}
                  placeholder="התייחסות מילולית (לא חובה)"
                  value={draft.professionalFeedback[metric.key] ?? ""}
                  onChange={(event) =>
                    update("professionalFeedback", { ...draft.professionalFeedback, [metric.key]: event.target.value })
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
            <EditorField label="החלטה">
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
                <p className="text-2xs font-bold text-text-muted">ציון משוקלל</p>
                <p className="truncate text-2xs text-text-muted">מחושב אוטומטית</p>
              </div>
              <p className="text-2xl font-extrabold tabular-nums text-accent-primary" dir="ltr">
                {score ?? "—"}
              </p>
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <EditorField label="הסיבות להחלטה">
              <textarea
                className={fieldClass}
                rows={3}
                placeholder="הסיבות להחלטה…"
                value={draft.decisionReasoning}
                onChange={(event) => update("decisionReasoning", event.target.value)}
              />
            </EditorField>
            <EditorField label="הערות">
              <textarea
                className={fieldClass}
                rows={3}
                placeholder="הערות…"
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
