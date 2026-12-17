import type { AgamRankColor } from "@/modules/agam/types";

/**
 * How likely a candidate is to be accepted, chosen by a manager on the ranking page
 * (stored in `agam_candidates.rank_color`). Candidate rows are tinted with it.
 * green — תקין לגמרי · orange (shown as yellow) — יש מגבלות אבל תקין · red — ספק אם יתקבל.
 */
export const CANDIDATE_TONES: Array<{ key: AgamRankColor; label: string; dot: string; row: string }> = [
  { key: "green", label: "תקין לגמרי", dot: "bg-emerald-500", row: "bg-emerald-500/[0.07] ring-1 ring-inset ring-emerald-500/25" },
  { key: "orange", label: "יש מגבלות, אבל תקין", dot: "bg-amber-400", row: "bg-amber-400/[0.10] ring-1 ring-inset ring-amber-400/35" },
  { key: "red", label: "ספק אם יתקבל", dot: "bg-rose-500", row: "bg-rose-500/[0.07] ring-1 ring-inset ring-rose-500/25" },
];

export function candidateToneRowClass(color: AgamRankColor | null | undefined): string {
  return CANDIDATE_TONES.find((tone) => tone.key === color)?.row ?? "";
}
