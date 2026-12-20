/** Candidate-uploaded photos of fitness/sports test results (shown under מבחנים וציונים). */
export const SPORTS_RESULTS_DOC_TYPE = "תוצאות ספורט";

export const DOC_TYPES = [
  "חוו״ד 870",
  "סכמ״ר אל״מ",
  "סכמ״ר סא״ל",
  "תדפיס ת״ש מקוצר",
  "טופס 1004",
  "טופס 102",
  "מתכונת קורס קצינים",
  "מסמכים רפואיים מיוחדים",
  SPORTS_RESULTS_DOC_TYPE,
  "קורות חיים",
  "אישור לימודים",
  "אישור רפואי",
  "גיליון ציונים",
  "צילום תעודת זהות",
  "מסמך אחר",
];

export type RequiredDocument = {
  key: string;
  type: string;
  reason: string;
  /** Cycle milestone from which the candidate is asked for it (officers team, 2026-12-18). */
  opensAfter?: "hasbara" | "prep_day";
};

export const DOCUMENT_OPENS_LABEL: Record<NonNullable<RequiredDocument["opensAfter"]>, string> = {
  hasbara: "נפתח אחרי כנס ההסברה",
  prep_day: "נפתח אחרי היום המכין",
};

/** Whether a required document is open for the candidate today, by the cycle's schedule. */
export function isRequiredDocumentOpen(
  doc: RequiredDocument,
  schedule: Record<string, string | null | undefined> | null | undefined,
  todayKey: string,
): boolean {
  if (!doc.opensAfter) return true;
  const day = schedule?.[doc.opensAfter];
  return typeof day === "string" && day.slice(0, 10) <= todayKey;
}

const ALWAYS_REQUIRED: RequiredDocument[] = [
  { key: "870", type: "חוו״ד 870", reason: "נדרש לכל מועמד", opensAfter: "hasbara" },
  { key: "tash-short", type: "תדפיס ת״ש מקוצר", reason: "נדרש לכל מועמד", opensAfter: "prep_day" },
  { key: "form-1004", type: "טופס 1004", reason: "נדרש לכל מועמד", opensAfter: "prep_day" },
  { key: "form-102", type: "טופס 102", reason: "נדרש לכל מועמד", opensAfter: "prep_day" },
  { key: "medical-special", type: "מסמכים רפואיים מיוחדים", reason: "נדרש לכל מועמד", opensAfter: "prep_day" },
  { key: "officers-course-format", type: "מתכונת קורס קצינים", reason: "נדרש לכל מועמד", opensAfter: "prep_day" },
];

/** Required uploads: baseline set for every candidate; סכמ״ר by planning index 2 + דפ״ר. */
export function requiredDocuments(candidate: {
  planning_index: number | null;
  dapar: number | null;
}): RequiredDocument[] {
  const docs: RequiredDocument[] = [...ALWAYS_REQUIRED];
  if (candidate.planning_index === 2 && candidate.dapar != null) {
    docs.push(
      candidate.dapar <= 30
        ? { key: "sakmar-alam", type: "סכמ״ר אל״מ", reason: "מדד תכנוני 2 · דפ״ר 30 ומטה", opensAfter: "prep_day" }
        : { key: "sakmar-saal", type: "סכמ״ר סא״ל", reason: "מדד תכנוני 2 · דפ״ר מעל 30", opensAfter: "prep_day" },
    );
  }
  return docs;
}

function normalizeDocLabel(value: string): string {
  return value.replace(/[״"'׳\s-]/g, "");
}

export function documentMatchesType(
  document: { document_type: string | null; name: string },
  type: string,
): boolean {
  const target = normalizeDocLabel(type);
  if (!target) return false;
  const typeLabel = normalizeDocLabel(document.document_type ?? "");
  const nameLabel = normalizeDocLabel(document.name ?? "");
  return typeLabel.includes(target) || nameLabel.includes(target);
}

export function isSportsResultsDocument(document: {
  document_type: string | null;
  name?: string;
}): boolean {
  return documentMatchesType(
    { document_type: document.document_type, name: document.name ?? "" },
    SPORTS_RESULTS_DOC_TYPE,
  );
}

export const SOURCE_LABELS: Record<string, string> = {
  candidate: "המועמד",
  evaluator: "ממיין",
  ramad: "רמ״ד איתור",
  admin: "מנהל מערכת",
};

export const ACCEPTED_FILE_TYPES = ".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png";

/** Serverless request bodies cap at ~4.5MB, so DB-stored files stay under that. */
export const MAX_UPLOAD_BYTES_WITHOUT_BLOB = 4 * 1024 * 1024;
export const MAX_UPLOAD_BYTES_WITH_BLOB = 10 * 1024 * 1024;

export const DB_FILE_PREFIX = "db:";

export function formatFileSize(bytes: number | null | undefined): string {
  if (bytes == null || !Number.isFinite(bytes)) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function isCustomDocType(documentType: string): boolean {
  return documentType === "מסמך אחר" || documentType === "אחר";
}

function oneOf(expected: string): string[] {
  return String(expected)
    .split("|")
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

export function evalCondition(
  operator: string | null | undefined,
  value: unknown,
  expected: string | null | undefined,
): boolean {
  if (!expected && expected !== "0") return true;
  const op = operator || "eq";
  const left = value;
  const right = expected;
  switch (op) {
    case "neq":
      return !oneOf(right).includes(String(left));
    case "gt":
      return Number(left) > Number(right);
    case "lt":
      return Number(left) < Number(right);
    case "gte":
      return Number(left) >= Number(right);
    case "lte":
      return Number(left) <= Number(right);
    case "eq":
    default:
      // "a|b" = any of the listed answers (e.g. marriage plans only for רווק/ה|גרוש/ה).
      return oneOf(right).includes(String(left));
  }
}
