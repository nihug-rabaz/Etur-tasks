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
