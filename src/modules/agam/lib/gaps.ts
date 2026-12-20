import { toDateInputValue } from "@/modules/agam/lib/date-format";
import type { AgamCandidate } from "@/modules/agam/types";

export type AgamGapCandidate = Pick<AgamCandidate, "planning_index" | "release_date" | "cycle_bahad1_date" | "gaps"> &
  Partial<Pick<AgamCandidate, "questionnaire_data" | "kahas">>;

export const GAP_MEDICAL_TASH = "ת״ש רפואי";
export const GAP_ASSIGNMENT_LIMIT = "מגבלת שיבוץ";

function answer(candidate: AgamGapCandidate, key: string): string {
  const value = (candidate.questionnaire_data as Record<string, unknown> | null | undefined)?.[key];
  return typeof value === "string" ? value.trim() : "";
}

function addMonths(dateKey: string, months: number): string {
  const date = new Date(`${dateKey}T00:00:00`);
  date.setMonth(date.getMonth() + months);
  return toDateInputValue(date);
}

/** Gaps derived from the candidate's data. */
export function derivedGaps(candidate: AgamGapCandidate): string[] {
  const gaps: string[] = [];
  const release = candidate.release_date ? toDateInputValue(candidate.release_date) : "";
  const bahad1 = candidate.cycle_bahad1_date ? toDateInputValue(candidate.cycle_bahad1_date) : "";
  if (release && bahad1) {
    // Up to ~2 months after Bahad 1 intake (קק״צ) → sipuach keva allocation.
    if (release <= addMonths(bahad1, 2)) gaps.push("הקצאת קבע- נקלט בסיפוח");
    // Within 7 months of intake inclusive (e.g. 1 Mar → through 1 Oct).
    if (release <= addMonths(bahad1, 7)) gaps.push("כנגד הוראת רע״ן משא״ן");
  }
  if (candidate.planning_index === 1) gaps.push("נדרש רח״ט תומכ״א");
  if (candidate.planning_index === 2) gaps.push("נדרש באישור ראש עתכא״ס");
  // From the questionnaire (Baruchi, 2026-12-17): any medical ת״ש, and "yes" to an assignment limit.
  if (answer(candidate, "has_tash") === "כן" && answer(candidate, "tash_medical") === "כן") gaps.push(GAP_MEDICAL_TASH);
  if (answer(candidate, "assignment_limit") === "כן") gaps.push(GAP_ASSIGNMENT_LIMIT);
  // Any קה״ס is a gap (officers team, 2026-12-18).
  if (candidate.kahas != null) gaps.push(`קה״ס ${candidate.kahas}`);
  return gaps;
}

/** Gaps typed by staff, stored one per line in `agam_candidates.gaps`. */
export function manualGaps(candidate: Pick<AgamCandidate, "gaps">): string[] {
  return [
    ...new Set(
      (candidate.gaps ?? "")
        .split("\n")
        .map((gap) => gap.trim())
        .filter(Boolean),
    ),
  ];
}

export function serializeManualGaps(gaps: string[]): string | null {
  const clean = [...new Set(gaps.map((gap) => gap.trim()).filter(Boolean))];
  return clean.length > 0 ? clean.join("\n") : null;
}

export function candidateGaps(candidate: AgamGapCandidate): string[] {
  return [...new Set([...derivedGaps(candidate), ...manualGaps(candidate)])];
}
