import { toneSoftClass, type Tone } from "@/components/ds/cx";
import type { AgamStageKey } from "@/modules/agam/types";

export const AGAM_STAGES: Array<{
  key: AgamStageKey;
  name: string;
  description: string;
  ramadOnly?: boolean;
}> = [
  {
    key: "day_selection",
    name: "יום המיונים",
    description: "ריאיונות והערכות יום מיונים",
  },
  {
    key: "preparation_day",
    name: "היום המכין",
    description:
      "הערכת היום המכין — מקראות ישראל, העברת שיחה, דינמיקות חברתיות והתרשמות כללית",
  },
  {
    key: "smach",
    name: "סמ״ח",
    description: "הערכת סמ״ח — מבחני סף, הערכה מקצועית, ציון משוקלל והחלטה",
  },
  {
    key: "documents",
    name: "מסמכים",
    description: "ניהול מסמכי המועמד",
  },
  {
    key: "final_decision",
    name: "החלטה סופית",
    description: "החלטת מעבר ודוח סופי",
    ramadOnly: true,
  },
];

export const STATUS_LABELS: Record<string, string> = {
  pending: "ממתין",
  passed: "עבר",
  not_passed: "לא עבר",
};

/** Candidate status → design-system tone (see src/styles/design-system.css). */
export const STATUS_TONE: Record<string, Tone> = {
  pending: "warning",
  passed: "success",
  not_passed: "danger",
};

/** Class string for status chips that are not yet on <Badge>. */
export const STATUS_TONES: Record<string, string> = {
  pending: toneSoftClass.warning,
  passed: toneSoftClass.success,
  not_passed: toneSoftClass.danger,
};

export type AgamThresholdInputType = "score" | "time" | "count";

export type AgamThresholdFamily = "mikraot_israel" | "weapon_test" | "fitness_run" | "fitness_strength";

const THRESHOLD_ATTEMPTS = [1, 2, 3, 4] as const;

/** Old single-key fields → attempt #1 (read fallback only). */
export const LEGACY_THRESHOLD_KEYS: Record<string, string> = {
  mikraot_israel: "mikraot_israel_1",
  weapon_test: "weapon_test_1",
  fitness_run: "fitness_run_1",
  fitness_strength: "fitness_strength_1",
};

export function thresholdFamily(key: string): AgamThresholdFamily | null {
  const match = key.match(/^(mikraot_israel|weapon_test|fitness_run|fitness_strength)(?:_\d+)?$/);
  return (match?.[1] as AgamThresholdFamily | undefined) ?? null;
}

export const THRESHOLD_TESTS: Array<{
  key: string;
  label: string;
  inputType: AgamThresholdInputType;
  inputLabel?: string;
  family: AgamThresholdFamily;
  attempt: number;
}> = [
  ...THRESHOLD_ATTEMPTS.map((attempt) => ({
    key: `mikraot_israel_${attempt}`,
    label: `מקראות ישראל ${attempt}`,
    inputType: "score" as const,
    inputLabel: "ציון 1–100",
    family: "mikraot_israel" as const,
    attempt,
  })),
  ...THRESHOLD_ATTEMPTS.map((attempt) => ({
    key: `weapon_test_${attempt}`,
    label: `בוחן נשק ${attempt}`,
    inputType: "score" as const,
    inputLabel: "ציון 1–100",
    family: "weapon_test" as const,
    attempt,
  })),
  ...THRESHOLD_ATTEMPTS.map((attempt) => ({
    key: `fitness_run_${attempt}`,
    label: `ריצה ${attempt}`,
    inputType: "time" as const,
    inputLabel: "זמן ריצה:",
    family: "fitness_run" as const,
    attempt,
  })),
  ...THRESHOLD_ATTEMPTS.map((attempt) => ({
    key: `fitness_strength_${attempt}`,
    label: `שכיבות סמיכה ${attempt}`,
    inputType: "count" as const,
    inputLabel: "כמות שכיבות סמיכה:",
    family: "fitness_strength" as const,
    attempt,
  })),
];

/** Pass cutoffs by family (auto עבר / לא עבר). */
export const THRESHOLD_PASS: Record<AgamThresholdFamily, { scoreMin?: number; countMin?: number; timeMax?: string }> = {
  mikraot_israel: { scoreMin: 70 },
  weapon_test: { scoreMin: 70 },
  fitness_run: { timeMax: "17:10" },
  fitness_strength: { countMin: 12 },
};

/** Parse "m:ss" / "mm:ss" into total seconds. Returns null if invalid. */
export function parseThresholdTime(raw: string | null | undefined): number | null {
  if (raw == null) return null;
  const match = String(raw).trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const minutes = Number(match[1]);
  const seconds = Number(match[2]);
  if (!Number.isFinite(minutes) || !Number.isFinite(seconds) || seconds >= 60) return null;
  return minutes * 60 + seconds;
}

type ThresholdPassInput = {
  score?: number | null;
  time?: string | null;
  count?: number | null;
};

/** Derive עבר/לא עבר from the entered value. Null when there is no usable value. */
export function computeThresholdPass(key: string, entry: ThresholdPassInput | null | undefined): boolean | null {
  if (!entry) return null;
  const family = thresholdFamily(key);
  const rule = family ? THRESHOLD_PASS[family] : undefined;
  if (!rule) return null;

  if (rule.scoreMin != null) {
    const score = entry.score;
    if (score == null || !Number.isFinite(Number(score))) return null;
    return Number(score) >= rule.scoreMin;
  }
  if (rule.countMin != null) {
    const count = entry.count;
    if (count == null || !Number.isFinite(Number(count))) return null;
    return Number(count) >= rule.countMin;
  }
  if (rule.timeMax != null) {
    const actual = parseThresholdTime(entry.time);
    const max = parseThresholdTime(rule.timeMax);
    if (actual == null || max == null) return null;
    return actual <= max;
  }
  return null;
}

/** Attach auto `pass` onto a threshold entry from its numeric/time fields. */
export function withAutoThresholdPass<T extends ThresholdPassInput & { pass?: boolean | null }>(
  key: string,
  entry: T,
): T {
  return { ...entry, pass: computeThresholdPass(key, entry) };
}

/** Map legacy single keys onto attempt #1; keep modern keys as-is. */
export function normalizeThresholdTests<T>(
  raw: Record<string, T> | null | undefined,
): Record<string, T> {
  if (!raw) return {};
  const next: Record<string, T> = { ...raw };
  for (const [legacy, modern] of Object.entries(LEGACY_THRESHOLD_KEYS)) {
    if (next[modern] == null && next[legacy] != null) {
      next[modern] = next[legacy];
    }
  }
  return next;
}

export const PROFESSIONAL_CRITERIA: Array<{ key: string; label: string }> = [
  { key: "public_speaking", label: "עמידה ודיבור בפני קהל" },
  { key: "content_preparation", label: "הכנת והעברת תוכן" },
  { key: "odt_engagement", label: "ODT ומעורבות" },
  { key: "command_experience", label: "התנסות פיקודית" },
  { key: "self_confidence", label: "ביטחון עצמי" },
  { key: "command_simulations", label: "סימולציות פיקודיות" },
  {
    key: "general_conduct",
    label: "התנהלות כללית (השתתפות, מעורבות, עמידה בזמנים, יחס לעמיתים וכד׳)",
  },
];

/**
 * The סמ״ח summary table ("עץ הערכה לסיום הסמ״ח", officers team 2026-12-22): every metric gets a 0–100 score and
 * a verbal note; the weights add up to 100%. כש״ג is 25% for push-ups and run together. מטווח is pass/fail only
 * (stored as 1/0) and doesn't count in the weighted score. Evaluations saved before this keep PROFESSIONAL_CRITERIA (1–5).
 */
export type SmachMetric = { key: string; label: string; weight: number | null; passFail?: boolean };

export const SMACH_METRICS: SmachMetric[] = [
  { key: "mikraot", label: "מקראות ישראל", weight: 30 },
  { key: "fitness_pushups", label: "כש״ג — שכיבות סמיכה", weight: 12.5 },
  { key: "fitness_run", label: "כש״ג — ריצה", weight: 12.5 },
  { key: "range", label: "מטווח", weight: null, passFail: true },
  { key: "audience", label: "עמידה מול קהל", weight: 10 },
  { key: "odt", label: "ODT", weight: 10 },
  { key: "military_writing", label: "כתיבה צבאית", weight: 5 },
  { key: "nakal_practical", label: "מבחן נק״ל מעשי", weight: 2.5 },
  { key: "nakal_theory", label: "מבחן נק״ל עיוני", weight: 2.5 },
  { key: "blind_map", label: "מפה עיוורת", weight: 2.5 },
  { key: "hatikva", label: "מבחן התקווה", weight: 2.5 },
  { key: "commander", label: "הערכת מפקד", weight: 10 },
];

/** True when a saved evaluation uses the old 1–5 criteria (before the summary table). */
export function isLegacySmachScores(scores: Record<string, number> | null | undefined): boolean {
  const keys = Object.keys(scores ?? {});
  if (keys.length === 0) return false;
  const newKeys = new Set(SMACH_METRICS.map((metric) => metric.key));
  return !keys.some((key) => newKeys.has(key));
}

/** Weighted score out of 100 over the metrics filled so far (null when none). */
export function smachWeightedScore(scores: Record<string, number> | null | undefined): number | null {
  let total = 0;
  let weights = 0;
  for (const metric of SMACH_METRICS) {
    const value = scores?.[metric.key];
    if (metric.weight == null || typeof value !== "number" || !Number.isFinite(value)) continue;
    total += value * metric.weight;
    weights += metric.weight;
  }
  return weights > 0 ? Math.round((total / weights) * 10) / 10 : null;
}

/** Interview / smach recommendation → tone. Both vocabularies (ממליץ…, מומלץ…) map the same way. */
export const RECOMMENDATION_TONE: Record<string, Tone> = {
  ממליץ: "success",
  "ממליץ בהסתייגות": "warning",
  "לא ממליץ": "danger",
  מומלץ: "success",
  "מומלץ בהסתייגות": "warning",
  "לא מומלץ": "danger",
};

export const RECOMMENDATION_TONES: Record<string, string> = Object.fromEntries(
  Object.entries(RECOMMENDATION_TONE).map(([key, tone]) => [key, toneSoftClass[tone]]),
);

export const RECOMMENDATIONS = ["ממליץ", "ממליץ בהסתייגות", "לא ממליץ"] as const;

export const SMACH_DECISIONS = ["מומלץ", "מומלץ בהסתייגות", "לא מומלץ"] as const;

export const STAGE_VIEWS: Array<{
  key: AgamStageKey;
  label: string;
  columnHeader: string;
  actionLabel: string;
}> = [
  {
    key: "day_selection",
    label: "יום המיונים",
    columnHeader: "ציון יום מיונים",
    actionLabel: "הערכת יום מיונים",
  },
  {
    key: "preparation_day",
    label: "היום המכין",
    columnHeader: "ממוצע היום המכין",
    actionLabel: "הערכת היום המכין",
  },
  {
    key: "smach",
    label: "סמ״ח",
    columnHeader: "סמ״ח",
    actionLabel: "הערכת סמ״ח",
  },
  {
    key: "documents",
    label: "מסמכים",
    columnHeader: "מסמכים",
    actionLabel: "פתח מסמכים",
  },
  {
    key: "final_decision",
    label: "החלטה סופית",
    columnHeader: "החלטה",
    actionLabel: "פתח החלטה סופית",
  },
];

/** Names of the four test attempts (Yair, 2026-12-20): 1 = the prep day, then a retake, then two in סמ״ח. */
export const ATTEMPT_LABELS = ["יום מכין", "מבחן 2", "סמ״ח מבחן 1", "סמ״ח מבחן 2"] as const;

export function attemptLabel(attempt: number): string {
  return ATTEMPT_LABELS[attempt - 1] ?? `מבחן ${attempt}`;
}
