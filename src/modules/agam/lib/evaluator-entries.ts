import { ClipboardCheck, Dumbbell, MessagesSquare, Sunrise, type LucideIcon } from "lucide-react";
import type {
  EvaluatorCycleSummary,
  EvaluatorEntryKind,
  EvaluatorEntryState,
} from "@/modules/agam/services/evaluator-portal.service";

export interface EvaluatorEntryMeta {
  kind: EvaluatorEntryKind;
  title: string;
  short: string;
  icon: LucideIcon;
  date: (cycle: EvaluatorCycleSummary) => string | null;
  /** Interview is one shared record per candidate; the rest are per evaluator. */
  shared: boolean;
}

export const EVALUATOR_ENTRIES: EvaluatorEntryMeta[] = [
  {
    kind: "interview",
    title: "ראיון אישי",
    short: "ראיון אישי",
    icon: MessagesSquare,
    date: (cycle) => cycle.selection_day,
    shared: true,
  },
  {
    kind: "evaluation",
    title: "הערכת יום מיונים",
    short: "הערכת יום מיונים",
    icon: ClipboardCheck,
    date: (cycle) => cycle.selection_day,
    shared: false,
  },
  {
    kind: "prep",
    title: "הערכת יום מכין",
    short: "הערכת יום מכין",
    icon: Sunrise,
    date: (cycle) => cycle.prep_day,
    shared: false,
  },
  {
    kind: "smach",
    title: "הערכת סמ״ח",
    short: "הערכת סמ״ח",
    icon: Dumbbell,
    date: (cycle) => cycle.smach_start,
    shared: false,
  },
];

export type EntryTone = "mine" | "others" | "empty";

export function entryTone(entry: EvaluatorEntryState): EntryTone {
  if (entry.mineId) return "mine";
  if (entry.done) return "others";
  return "empty";
}

/**
 * What must exist before an evaluator fills an entry (officers team, 2026-12-20):
 * the candidate's pre-screening questionnaire for everything, and the stages in order —
 * prep day only after a selection-day evaluation, סמ״ח only after a prep-day evaluation.
 * Returns the missing items (empty = may fill).
 */
export function entryBlockers(
  kind: EvaluatorEntryKind,
  context: { hasQuestionnaire: boolean; entries: Record<EvaluatorEntryKind, Pick<EvaluatorEntryState, "done">> },
): string[] {
  const missing: string[] = [];
  if (!context.hasQuestionnaire) missing.push("שאלון מקדים");
  if (kind === "prep" && !context.entries.evaluation.done) missing.push("הערכת יום מיונים");
  if (kind === "smach" && !context.entries.prep.done) missing.push("הערכת יום מכין");
  return missing;
}

/** True when the questionnaire has real answers (staff-created files may have none). */
export function hasQuestionnaireAnswers(questionnaire: unknown): boolean {
  if (!questionnaire || typeof questionnaire !== "object") return false;
  return Object.values(questionnaire as Record<string, unknown>).some(
    (value) => value != null && String(value).trim() !== "",
  );
}
