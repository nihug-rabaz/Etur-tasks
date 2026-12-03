/** Shared (server + client) definitions of the automatic candidate notifications. */

export type NotificationAnchor = "registration" | "selection_day" | "prep_day" | "smach_end";
export type NotificationAudience = "all" | "needs_sakmar" | "selected";
export type NotificationPhase = "registration" | "after_selection" | "after_prep" | "after_smach";
/** A candidate who already did this is skipped (no reminder needed). */
export type NotificationSkipWhen = "doc_870" | "doc_sakmar" | "interview_part";

export interface NotificationRuleSettings {
  enabled: boolean;
  anchor: NotificationAnchor;
  /** Negative = before the anchor, positive = after. */
  offsetDays: number;
  /** HH:MM, Israel time. */
  sendTime: string;
  audience: NotificationAudience;
  title: string;
  body: string;
  linkUrl: string | null;
}

export interface NotificationRuleDef extends NotificationRuleSettings {
  key: string;
  phase: NotificationPhase;
  label: string;
  skipWhen?: NotificationSkipWhen;
}

export interface NotificationRuleConfig extends NotificationRuleDef {
  sentCount: number;
  selectedCount: number;
  customized: boolean;
}

export const PHASE_META: Array<{ key: NotificationPhase; label: string; hint: string }> = [
  { key: "registration", label: "אחרי ההרשמה", hint: "תזכורות מסמכים ושאלון ראיון אישי" },
  { key: "after_selection", label: "אחרי יום המיונים", hint: "הכנה ליום המכין והנחיות" },
  { key: "after_prep", label: "אחרי יום המכין", hint: "המשך תהליך" },
  { key: "after_smach", label: "אחרי סמ״ח", hint: "הכנה לבה״ד 1" },
];

export const ANCHOR_LABELS: Record<NotificationAnchor, string> = {
  registration: "ההרשמה",
  selection_day: "יום המיונים",
  prep_day: "יום המכין",
  smach_end: "סיום סמ״ח",
};

const SAME_DAY_LABELS: Record<NotificationAnchor, string> = {
  registration: "ביום ההרשמה",
  selection_day: "ביום המיונים",
  prep_day: "ביום המכין",
  smach_end: "ביום סיום סמ״ח",
};

export const AUDIENCE_LABELS: Record<NotificationAudience, string> = {
  all: "כל המועמדים",
  needs_sakmar: "מי שמסומן ״צריך סכמר״",
  selected: "מועמדים שבחרתי",
};

export const SEND_GRACE_DAYS = 3;
export const DEFAULT_LINK = "/agam/me";

const DEFAULTS: NotificationRuleDef[] = [
  {
    key: "reg_upload_870",
    phase: "registration",
    label: "תזכורת להעלאת חוו״ד 870",
    anchor: "registration",
    offsetDays: 1,
    sendTime: "10:00",
    audience: "all",
    enabled: false,
    title: "תזכורת: העלאת חוו״ד 870",
    body: "{שם}, נא להעלות את חוו״ד 870 לתיק האישי שלך באתר.",
    linkUrl: DEFAULT_LINK,
    skipWhen: "doc_870",
  },
  {
    key: "reg_upload_sakmar",
    phase: "registration",
    label: "תזכורת להעלאת סכמ״ר",
    anchor: "registration",
    offsetDays: 1,
    sendTime: "10:05",
    audience: "needs_sakmar",
    enabled: false,
    title: "תזכורת: העלאת סכמ״ר",
    body: "{שם}, נדרש להעלות סכמ״ר לתיק האישי שלך באתר.",
    linkUrl: DEFAULT_LINK,
    skipWhen: "doc_sakmar",
  },
  {
    key: "reg_interview_questionnaire",
    phase: "registration",
    label: "שאלון ראיון אישי",
    anchor: "selection_day",
    offsetDays: -3,
    sendTime: "10:00",
    audience: "all",
    enabled: false,
    title: "שאלון ראיון אישי",
    body: "{שם}, לפני יום המיונים נא למלא את שאלון הראיון האישי.",
    linkUrl: "/agam/portal",
    skipWhen: "interview_part",
  },
  {
    key: "sel_contacts",
    phase: "after_selection",
    label: "שמות קצינת שלישות, משקית שלישות ומפקד ישיר",
    anchor: "selection_day",
    offsetDays: 1,
    sendTime: "10:00",
    audience: "all",
    enabled: false,
    title: "נדרשים פרטי גורמים ביחידה",
    body: "{שם}, נא להעביר לצוות הקורס את שמות קצינת השלישות, משקית השלישות והמפקד הישיר שלך.",
    linkUrl: DEFAULT_LINK,
  },
  {
    key: "sel_briefing",
    phase: "after_selection",
    label: "בראור",
    anchor: "selection_day",
    offsetDays: 1,
    sendTime: "11:00",
    audience: "selected",
    enabled: false,
    title: "עדכון בנוגע לבראור",
    body: "{שם}, בקרוב ייערך עליך בראור. נא להתעדכן מול צוות הקורס ולהיות זמין.",
    linkUrl: DEFAULT_LINK,
  },
  {
    key: "sel_presentation_topics",
    phase: "after_selection",
    label: "נושאי המצגות (5 דקות)",
    anchor: "selection_day",
    offsetDays: 2,
    sendTime: "10:00",
    audience: "all",
    enabled: false,
    title: "נושאי המצגות ליום המכין",
    body: "{שם}, נא להכין לפני יום המכין מצגת של חמש דקות בנושא שהוקצה לך, לפי הרשימה שנשלחה בוואטסאפ.",
    linkUrl: DEFAULT_LINK,
  },
  {
    key: "sel_prep_booklet",
    phase: "after_selection",
    label: "חוברת הכנה",
    anchor: "selection_day",
    offsetDays: 2,
    sendTime: "10:30",
    audience: "all",
    enabled: false,
    title: "חוברת ההכנה ליום המכין",
    body: "{שם}, חוברת ההכנה זמינה. נא לעבור עליה לפני יום המכין.",
    linkUrl: DEFAULT_LINK,
  },
  {
    key: "sel_officer_focus",
    phase: "after_selection",
    label: "מוקד קצונה — תיעוד שכיבות סמיכה",
    anchor: "selection_day",
    offsetDays: 2,
    sendTime: "11:00",
    audience: "selected",
    enabled: false,
    title: "מוקד קצונה — תיעוד שכיבות סמיכה",
    body: "{שם}, נשלחת למוקד קצונה. נא לשלוח תיעוד שלך מבצע שכיבות סמיכה בהתאם להנחיות.",
    linkUrl: DEFAULT_LINK,
  },
  {
    key: "sel_upload_presentations",
    phase: "after_selection",
    label: "העלאת מצגות לאפליקציה",
    anchor: "selection_day",
    offsetDays: 3,
    sendTime: "10:00",
    audience: "all",
    enabled: false,
    title: "העלאת המצגת לאפליקציה",
    body: "{שם}, נא להעלות את המצגת שלך לאפליקציה לפני יום המכין.",
    linkUrl: DEFAULT_LINK,
  },
  {
    key: "prep_briefing_2",
    phase: "after_prep",
    label: "בראור נוסף",
    anchor: "prep_day",
    offsetDays: 1,
    sendTime: "10:00",
    audience: "selected",
    enabled: false,
    title: "עדכון בנוגע לבראור נוסף",
    body: "{שם}, לאחר יום המכין ייערך עליך בראור נוסף. נא להתעדכן מול צוות הקורס.",
    linkUrl: DEFAULT_LINK,
  },
  {
    key: "smach_bahad1_docs",
    phase: "after_smach",
    label: "רשימת מסמכים לבה״ד 1",
    anchor: "smach_end",
    offsetDays: 1,
    sendTime: "10:00",
    audience: "all",
    enabled: false,
    title: "מסמכים לקראת בה״ד 1",
    body: "{שם}, רשימת המסמכים לבה״ד 1 מחכה לך באתר. נא להתחיל למלא.",
    linkUrl: DEFAULT_LINK,
  },
];

export const NOTIFICATION_RULE_DEFAULTS: readonly NotificationRuleDef[] = DEFAULTS;

export function findRuleDefault(key: string): NotificationRuleDef | undefined {
  return DEFAULTS.find((rule) => rule.key === key);
}

export function isAnchor(value: unknown): value is NotificationAnchor {
  return value === "registration" || value === "selection_day" || value === "prep_day" || value === "smach_end";
}

export function isAudience(value: unknown): value is NotificationAudience {
  return value === "all" || value === "needs_sakmar" || value === "selected";
}

export function isValidTime(value: unknown): value is string {
  return typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function timingSentence(rule: Pick<NotificationRuleSettings, "anchor" | "offsetDays" | "sendTime">): string {
  const anchor = ANCHOR_LABELS[rule.anchor];
  const days = Math.abs(rule.offsetDays);
  let when: string;
  if (days === 0) when = SAME_DAY_LABELS[rule.anchor];
  else if (rule.offsetDays < 0) when = `${days === 1 ? "יום אחד" : `${days} ימים`} לפני ${anchor}`;
  else when = `${days === 1 ? "יום אחד" : `${days} ימים`} אחרי ${anchor}`;
  return `${when} · ${rule.sendTime}`;
}

export function personalize(text: string, fullName: string): string {
  const first = fullName.trim().split(/\s+/)[0] ?? "";
  return text.replaceAll("{שם}", first || "מועמד");
}

// ---- date helpers (Israel wall clock, string based) ----

export function addDaysToDateKey(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return date.toISOString().slice(0, 10);
}

export function israelLocalNow(now: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jerusalem",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const map = Object.fromEntries(parts.map((part) => [part.type, part.value])) as Record<string, string>;
  const hour = map.hour === "24" ? "00" : map.hour;
  return `${map.year}-${map.month}-${map.day} ${hour}:${map.minute}`;
}

export function israelDateKey(date: Date): string {
  return israelLocalNow(date).slice(0, 10);
}

/** True when `nowLocal` is inside [due, due + grace). All values are "YYYY-MM-DD HH:MM" Israel local. */
export function isDueNow(anchorDate: string, rule: Pick<NotificationRuleSettings, "offsetDays" | "sendTime">, nowLocal: string): boolean {
  const dueDay = addDaysToDateKey(anchorDate, rule.offsetDays);
  const start = `${dueDay} ${rule.sendTime}`;
  const end = `${addDaysToDateKey(dueDay, SEND_GRACE_DAYS)} ${rule.sendTime}`;
  return nowLocal >= start && nowLocal < end;
}
