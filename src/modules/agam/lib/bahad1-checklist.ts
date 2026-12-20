export const BAHAD1_CHECKLIST = [
  "אישור רפואי בתוקף",
  "אישור למבדק",
  "סכמר למי שנדרש",
  "חווד 870",
  "מסמכי זימון והתחייבויות",
  "ציוד אישי לפי הנחיות בה״ד 1",
] as const;

export type Bahad1ChecklistItem = (typeof BAHAD1_CHECKLIST)[number];

/** Static folder shown in every candidate file (staff documents center + candidate portal). */
export const BAHAD1_CHECKLIST_FOLDER = {
  title: "צ׳ק ליסט לבה״ד 1",
  hint: "כל המסמכים והשאלונים צריכים להיות מוכנים יום לפני ההגעה לבה״ד 1.",
  documents: [{ name: "מה מביאים לבה״ד 1", href: "/docs/bahad1-checklist.pdf" }],
} as const;

/**
 * Configurable Bahad 1 checklist (admin tab "צ׳ק ליסט"): each item opens to candidates either always
 * or once a cycle milestone's date has arrived. Candidates tick items themselves; ticks are stored
 * in `agam_candidates.pre_bahad1_checklist` keyed by item id (= the item's label for the defaults).
 */
export type Bahad1ChecklistConfigItem = {
  id: string;
  label: string;
  /** Cycle schedule key (e.g. "prep_day"); null = open from the start. */
  opensAfter: string | null;
  /** Days relative to that milestone: 0 = on the day, -1 = the day before. */
  offsetDays?: number;
};

export const DEFAULT_BAHAD1_CHECKLIST_CONFIG: Bahad1ChecklistConfigItem[] = [
  ...BAHAD1_CHECKLIST.map((label) => ({ id: label, label, opensAfter: null })),
  // The day before Bahad 1 (officers team, 2026-12-18).
  ...["בחני נשק דיגיטליים", "שאלון רפואה", "שאלון ת״ש", "שאלון קליטה (באתר צה״ל)"].map((label) => ({
    id: label,
    label,
    opensAfter: "bahad1_intake",
    offsetDays: -1,
  })),
];

function shiftDay(dayKey: string, days: number): string {
  const date = new Date(`${dayKey.slice(0, 10)}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function parseBahad1ChecklistConfig(raw: unknown): Bahad1ChecklistConfigItem[] {
  if (!Array.isArray(raw)) return DEFAULT_BAHAD1_CHECKLIST_CONFIG;
  const items = raw
    .map((row) => row as Partial<Bahad1ChecklistConfigItem>)
    .filter((row) => typeof row.label === "string" && row.label.trim())
    .map((row) => ({
      id: (typeof row.id === "string" && row.id.trim()) || row.label!.trim(),
      label: row.label!.trim(),
      opensAfter: typeof row.opensAfter === "string" && row.opensAfter ? row.opensAfter : null,
      offsetDays: Number.isFinite(Number(row.offsetDays)) ? Math.max(-30, Math.min(0, Math.trunc(Number(row.offsetDays)))) : 0,
    }));
  return items;
}

/** Items open for a cycle today: always-open ones, plus those whose milestone date has passed or is today. */
export function openBahad1ChecklistItems(
  config: Bahad1ChecklistConfigItem[],
  schedule: Record<string, string | null | undefined> | null | undefined,
  todayKey: string,
): Bahad1ChecklistConfigItem[] {
  return config.filter((item) => {
    if (!item.opensAfter) return true;
    const day = schedule?.[item.opensAfter];
    return typeof day === "string" && shiftDay(day, item.offsetDays ?? 0) <= todayKey;
  });
}
