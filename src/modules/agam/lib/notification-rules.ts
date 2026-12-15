/** Shared (server + client) definitions of the automatic candidate notifications. */

export type NotificationAnchor = "registration" | "selection_day" | "prep_day" | "smach_end" | "bahad1_intake";
export type NotificationAudience = "all" | "needs_sakmar" | "selected";
export type NotificationPhase = "registration" | "after_selection" | "after_prep" | "after_smach" | "bahad1_intake";

export const NOTIFICATION_ANCHORS: readonly NotificationAnchor[] = [
  "registration",
  "selection_day",
  "prep_day",
  "smach_end",
  "bahad1_intake",
];

/**
 * Repeats the rule every week on `weekday` (0 = Sunday), starting from the anchor + offset day
 * and stopping before the `until` anchor date (or forever when that date is unknown).
 */
export interface NotificationRepeat {
  weekday: number;
  until: NotificationAnchor;
}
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
  repeat?: NotificationRepeat;
}

export interface NotificationRuleConfig extends NotificationRuleDef {
  sentCount: number;
  selectedCount: number;
  customized: boolean;
}

export const PHASE_META: Array<{ key: NotificationPhase; label: string; hint: string }> = [
  { key: "registration", label: "בהרשמה", hint: "מסמכים ראשוניים" },
  { key: "after_selection", label: "אחרי יום המיונים", hint: "תוצאות כושר והכנה ליום המכין" },
  { key: "after_prep", label: "אחרי יום המכין", hint: "תוצאות כושר והכנה לבה״ד 1" },
  { key: "bahad1_intake", label: "יום הקליטה לבה״ד 1", hint: "שאלוני קליטה" },
];

export const ANCHOR_LABELS: Record<NotificationAnchor, string> = {
  registration: "ההרשמה",
  selection_day: "יום המיונים",
  prep_day: "יום המכין",
  smach_end: "סיום סמ״ח",
  bahad1_intake: "הקליטה לבה״ד 1",
};

const SAME_DAY_LABELS: Record<NotificationAnchor, string> = {
  registration: "ביום ההרשמה",
  selection_day: "ביום המיונים",
  prep_day: "ביום המכין",
  smach_end: "ביום סיום סמ״ח",
  bahad1_intake: "ביום הקליטה לבה״ד 1",
};

const WEEKDAY_LABELS = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];

export const AUDIENCE_LABELS: Record<NotificationAudience, string> = {
  all: "כל המועמדים",
  needs_sakmar: "מי שמסומן ״צריך סכמר״",
  selected: "מועמדים שבחרתי",
};

export const SEND_GRACE_DAYS = 3;
export const DEFAULT_LINK = "/agam/me";

/**
 * Baruchi's list ("משימות לחייל – מסלול קצונה") in his wording, with his two corrections:
 * after selection day the title became "שליחת תוצאות של שכיבות סמיכה וריצה (סרטון + תמונה מאפליקציית הריצה)",
 * and after prep day it became "שליחת תוצאות כושר נוסף" a week after; plus his added checklist status update.
 */
const DEFAULTS: NotificationRuleDef[] = [
  {
    key: "reg_initial_documents",
    phase: "registration",
    label: "בעת ההרשמה — העלאת מסמכים ראשוניים",
    anchor: "registration",
    offsetDays: 0,
    sendTime: "10:00",
    audience: "all",
    enabled: false,
    title: "העלאת מסמכים ראשוניים",
    body: "יש להעלות לאפליקציה את המסמכים הבאים:\nחוות דעת 870.\nסכמ\"ר סא\"ל/אל\"ם – למי שנדרש בלבד.\nיש לוודא שהמסמכים ברורים וקריאים.",
    linkUrl: DEFAULT_LINK,
    skipWhen: "doc_870",
  },
  {
    key: "sel_results_videos",
    phase: "after_selection",
    label: "לאחר יום המיונים — שליחת תוצאות של שכיבות סמיכה וריצה",
    anchor: "selection_day",
    offsetDays: 1,
    sendTime: "12:00",
    audience: "all",
    enabled: false,
    title: "שליחת תוצאות של שכיבות סמיכה וריצה (סרטון + תמונה מאפליקציית הריצה)",
    body: "עד סוף השבוע יש לשלוח:\nתוצאות יום המיונים.\nסרטון ביצוע שכיבות סמיכה.\nתמונה מאפליקציית הריצה.\nיש לוודא שהסרטונים מציגים את הביצוע בצורה ברורה.",
    linkUrl: DEFAULT_LINK,
  },
  {
    key: "prep_upload_presentation",
    phase: "after_selection",
    label: "3 ימים לפני יום המכין — העלאת מצגת",
    anchor: "prep_day",
    offsetDays: -3,
    sendTime: "10:00",
    audience: "all",
    enabled: false,
    title: "העלאת מצגת ליום המכין",
    body: "יש להעלות לאפליקציה את המצגת שהכנת לקראת יום המכין.\nיש לוודא שהמצגת מוכנה ומעודכנת לפני יום המכין.",
    linkUrl: DEFAULT_LINK,
  },
  {
    key: "prep_results_videos",
    phase: "after_prep",
    label: "שבוע אחרי יום המכין — שליחת תוצאות כושר נוסף",
    anchor: "prep_day",
    offsetDays: 7,
    sendTime: "12:00",
    audience: "all",
    enabled: false,
    title: "שליחת תוצאות כושר נוסף",
    body: "עד סוף השבוע יש לשלוח:\nתוצאות יום המכין.\nסרטון ביצוע ריצה.\nסרטון ביצוע שכיבות סמיכה.",
    linkUrl: DEFAULT_LINK,
  },
  {
    key: "prep_weekly_bahad1_docs",
    phase: "after_prep",
    label: "תזכורת שבועית — השלמת מסמכים לקראת הקליטה בבה\"ד",
    anchor: "prep_day",
    offsetDays: 1,
    sendTime: "09:00",
    audience: "all",
    enabled: false,
    title: "השלמת מסמכים לקראת הקליטה בבה\"ד",
    body: "לקראת הקליטה בבה\"ד, יש לוודא שכל המסמכים והאישורים הנדרשים מוכנים וזמינים.\nיש להשלים:\nאיסוף כלל המסמכים הנדרשים.\nהשגת פטורים רלוונטיים, במידת הצורך.\nבדיקה שכל האישורים הנדרשים לקליטה נמצאים ברשותך.",
    linkUrl: DEFAULT_LINK,
    repeat: { weekday: 0, until: "bahad1_intake" },
  },
  {
    key: "prep_checklist_status",
    phase: "after_prep",
    label: "שבועיים אחרי יום המכין — עדכון מצב למוקד קצונה",
    anchor: "prep_day",
    offsetDays: 14,
    sendTime: "10:00",
    audience: "all",
    enabled: false,
    title: "עדכון מצב מפורט למוקד קצונה של הצ'ק ליסט לבה\"ד",
    body: "יש לשלוח למוקד קצונה עדכון מצב מפורט של הצ'ק ליסט לבה\"ד.",
    linkUrl: DEFAULT_LINK,
  },
  {
    key: "intake_questionnaires",
    phase: "bahad1_intake",
    label: "ביום הקליטה — מילוי שאלוני קליטה",
    anchor: "bahad1_intake",
    offsetDays: 0,
    sendTime: "07:00",
    audience: "all",
    enabled: false,
    title: "מילוי שאלוני קליטה",
    body: "יש להיכנס למערכת ולמלא את שאלוני הקליטה הבאים:\nשאלון ת\"ש.\nשאלון רפואי.",
    linkUrl: DEFAULT_LINK,
  },
];

export const NOTIFICATION_RULE_DEFAULTS: readonly NotificationRuleDef[] = DEFAULTS;

export function findRuleDefault(key: string): NotificationRuleDef | undefined {
  return DEFAULTS.find((rule) => rule.key === key);
}

export function isAnchor(value: unknown): value is NotificationAnchor {
  return typeof value === "string" && (NOTIFICATION_ANCHORS as readonly string[]).includes(value);
}

export function isAudience(value: unknown): value is NotificationAudience {
  return value === "all" || value === "needs_sakmar" || value === "selected";
}

export function isValidTime(value: unknown): value is string {
  return typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function timingSentence(
  rule: Pick<NotificationRuleSettings, "anchor" | "offsetDays" | "sendTime"> & { repeat?: NotificationRepeat },
): string {
  const anchor = ANCHOR_LABELS[rule.anchor];
  const days = Math.abs(rule.offsetDays);
  let when: string;
  if (days === 0) when = SAME_DAY_LABELS[rule.anchor];
  else if (rule.offsetDays < 0) when = `${days === 1 ? "יום אחד" : `${days} ימים`} לפני ${anchor}`;
  else when = `${days === 1 ? "יום אחד" : `${days} ימים`} אחרי ${anchor}`;
  if (rule.repeat) {
    const weekday = WEEKDAY_LABELS[rule.repeat.weekday] ?? "";
    return `כל יום ${weekday}, החל מ${when} ועד ${ANCHOR_LABELS[rule.repeat.until]} · ${rule.sendTime}`;
  }
  return `${when} · ${rule.sendTime}`;
}

/** Log key for one delivery: plain rule key, or `key#YYYY-MM-DD` for each occurrence of a weekly rule. */
export function occurrenceLogKey(ruleKey: string, occurrenceDay: string | null): string {
  return occurrenceDay ? `${ruleKey}#${occurrenceDay}` : ruleKey;
}

export function baseRuleKey(logKey: string): string {
  const hash = logKey.indexOf("#");
  return hash === -1 ? logKey : logKey.slice(0, hash);
}

function weekdayOfDateKey(dateKey: string): number {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/**
 * For a weekly rule: the occurrence day whose send window contains `nowLocal`, or null.
 * Occurrences fall on `repeat.weekday`, on/after `startDay` and strictly before `untilDay`.
 */
export function dueWeeklyOccurrence(
  startDay: string,
  untilDay: string | null,
  repeat: NotificationRepeat,
  sendTime: string,
  nowLocal: string,
): string | null {
  const today = nowLocal.slice(0, 10);
  for (let back = 0; back <= SEND_GRACE_DAYS; back += 1) {
    const day = addDaysToDateKey(today, -back);
    if (weekdayOfDateKey(day) !== repeat.weekday) continue;
    if (day < startDay) return null;
    if (untilDay && day >= untilDay) continue;
    return isDueNow(day, { offsetDays: 0, sendTime }, nowLocal) ? day : null;
  }
  return null;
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
