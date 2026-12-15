/** Shared (server + client) definitions of the automatic manager process tasks ("התראות למנהלים"). */

import type { AgamCycleScheduleKey } from "@/modules/agam/types";

export interface ProcessTaskRuleSettings {
  enabled: boolean;
  /** Cycle schedule milestone the due date is counted from. */
  anchor: AgamCycleScheduleKey;
  /** Negative = before the milestone, positive = after. */
  offsetDays: number;
  title: string;
  description: string;
}

export interface ProcessTaskRuleDef extends ProcessTaskRuleSettings {
  key: string;
}

export interface ProcessTaskRuleConfig extends ProcessTaskRuleDef {
  /** Cycles where this rule already created its task. */
  createdCount: number;
  customized: boolean;
}

/** Every default is on: these tasks were created automatically before they became configurable. */
const DEFAULTS: ProcessTaskRuleDef[] = [
  {
    key: "hasbara_venue",
    anchor: "hasbara",
    offsetDays: -7,
    enabled: true,
    title: "כנס הסברה — שריון אולם ודוברים",
    description: "שבוע לפני הכנס — לשריין אולם רב-תכליתי ולשריין דוברים לכנס ההסברה.",
  },
  {
    key: "hasbara_notify_commanders",
    anchor: "hasbara",
    offsetDays: -7,
    enabled: true,
    title: "כנס הסברה — עדכון מפקדים ושלישות",
    description:
      "שבוע לפני הכנס — לשלוח מייל למפקדים ולשלישות עם תאריך הכנס ולעדכן בקבוצת הוואטסאפ של המפקדים. לשלוח בקבוצה את לוח הזמנים של הכנס (בקבצים האזרחיים).",
  },
  {
    key: "hasbara_final_prep",
    anchor: "hasbara",
    offsetDays: -1,
    enabled: true,
    title: "כנס הסברה — היערכות אחרונה",
    description:
      "יום לפני הכנס — לוודא שהכיבוד הוזמן; רולאפים, אל-בד ולוח זמנים מוכנים; המצגת מעודכנת ותקינה; קישור Google Forms למשוב מופיע במצגת ועובד; כל ההיערכות הלוגיסטית הושלמה.",
  },
  {
    key: "hasbara_course_format",
    anchor: "hasbara",
    offsetDays: 1,
    enabled: true,
    title: "לבדוק מתכונת קורס קצינים ומגבלות שיבוץ",
    description: "אחרי כנס ההסברה — לבדוק את מתכונת קורס הקצינים ואם יש מגבלות שיבוץ.",
  },
  {
    key: "hasbara_attendance",
    anchor: "hasbara",
    offsetDays: 1,
    enabled: true,
    title: "כנס הסברה — טבלת נוכחות",
    description: "יום אחרי הכנס — להכין טבלת נוכחות מסודרת של כל המשתתפים ולהזין אותם בטבלת המעקב המרכזית.",
  },
  {
    key: "hasbara_follow_up",
    anchor: "hasbara",
    offsetDays: 1,
    enabled: true,
    title: "כנס הסברה — המשך תהליך",
    description:
      "לעבור על המשובים ולהפיק רשימת חיילים שמעוניינים להמשיך, כולל המפקד הישיר וקצינת השלישות; לבקש מהפיקודים חוו״ד 870 וסכמ״ר סא״ל לנדרשים; לשלוח לחיילים את אוגדן ההכנה לקצונה.",
  },
  {
    key: "selection_bookings",
    anchor: "selection_day",
    offsetDays: -7,
    enabled: true,
    title: "יום מיונים — שריונים וזימונים",
    description:
      "שבוע לפני — לשריין חדר הנצחה, דוברים ומעבירים; להוציא הוראת זימון למעבירים (אלעד ימ והרב עמר שלו) במערכת הזימונית.",
  },
  {
    key: "selection_notify",
    anchor: "selection_day",
    offsetDays: -7,
    enabled: true,
    title: "יום מיונים — עדכון מפקדים ומועמדים",
    description:
      "שבוע לפני — מייל למפקדים ולשלישות עם התאריך ועדכון בקבוצת המפקדים; לפתוח קבוצת וואטסאפ למועמדים ולשלוח בה את התאריך; לשלוח הנחיה לאיתור המתכונת הרפואית (תיק אישי במערכת אנשים ← ״מתכונת קק״צ״) והוראה לשליחת תוצאות בראור לפי המתכונת.",
  },
  {
    key: "selection_final_prep",
    anchor: "selection_day",
    offsetDays: -1,
    enabled: true,
    title: "יום מיונים — היערכות אחרונה",
    description:
      "יום לפני — כיבוד (קפה, עוגיות, מיץ, מים, חד״פ); מצגת מעודכנת למחזור; דינמיקות והדפסת חומרים (נאס״א, ציוד לגשר); תגי שם; לשלוח לחיילים את מקראות ישראל; לעדכן את שאלון הראיון האישי ולשלוח לגורמים; רולאפים וסידור החדר.",
  },
  {
    key: "selection_summary",
    anchor: "selection_day",
    offsetDays: 1,
    enabled: true,
    title: "יום מיונים — סיכום והמשך",
    description:
      "יום אחרי — לבקש מכל ממשיך את שמות קצינת השלישות, משקית השלישות והמפקד הישיר; לשלוח למפקדים ולקצינות השלישות סיכום של הממשיכים; למלא את פורמט הראיון; לעדכן את החיילים מי ממשיך (מומלץ בטלפון).",
  },
  {
    key: "selection_mabdak",
    anchor: "selection_day",
    offsetDays: 1,
    enabled: true,
    title: "יום מיונים — מבדקים וחוו״ד",
    description:
      "לקבל ממדור מבדק את תאריך המבדקים והקצאות המועמדים; לאסוף מהמפקדים את חוו״ד 870; למתכונת 1/2 עם דפ״ר מתחת ל-50 — לקבל אישור למבדק נעמ״בק.",
  },
  {
    key: "prep_bookings",
    anchor: "prep_day",
    offsetDays: -7,
    enabled: true,
    title: "יום מכין — שריונים וזימונים",
    description:
      "שבוע לפני — לשריין חדר הנצחה, דוברים ומעבירים; להוציא הוראת זימון למעבירים (אלעד ימ ועמר שלו) במערכת הזימונית.",
  },
  {
    key: "prep_notify",
    anchor: "prep_day",
    offsetDays: -7,
    enabled: true,
    title: "יום מכין — עדכון מפקדים ומועמדים",
    description:
      "שבוע לפני — מייל למפקדים ולשלישות ועדכון בקבוצת המפקדים; לשלוח לחיילים את נושאי המצגות (5 דקות), את התאריך ולוח הזמנים, ואת המועדים לבראור נוסף.",
  },
  {
    key: "prep_final_prep",
    anchor: "prep_day",
    offsetDays: -1,
    enabled: true,
    title: "יום מכין — היערכות אחרונה",
    description:
      "יום לפני — מצגת מוכנה ומעודכנת; דינמיקות (נאס״א, עיגולים בדשא, מגבות, מספרים וציוד); מבחני מקראות ישראל ונשק להדפסה כולל תשובונים; תגי שם; כיבוד; רולאפים וסידור החדר.",
  },
  {
    key: "prep_mabdak_list",
    anchor: "prep_day",
    offsetDays: 1,
    enabled: true,
    title: "יום מכין — הכנה למבדקים",
    description:
      "להודיע בקבוצת החיילים על הנהלים ותאריך המבדקים; לאסוף מכל מועמד שם מלא, מ״א, ת״ז, מייל אזרחי וטלפון; לשלוח רשימת מועמדים למדור מבדק (מייל אזרחי) ולקצינה ולחיילת במדור (מייל צבאי) — עד יום רביעי שלפני המבדקים.",
  },
  {
    key: "smach_schedule_raan",
    anchor: "smach_start",
    offsetDays: 0,
    enabled: true,
    title: "לקבוע ראיונות עם רע״ן משא״ן",
    description: "בזמן הסמ״ח — לקבוע למועמדים ראיונות עם רע״ן משא״ן ולעדכן את התאריך בציר הזמן של המחזור.",
  },
  {
    key: "raan_service_extension",
    anchor: "raan_interviews",
    offsetDays: 0,
    enabled: true,
    title: "להחתים על הארכת שירות",
    description: "ביום הראיונות עם רע״ן משא״ן — להחתים את החיילים על הארכת שירות.",
  },
  {
    key: "intake_arrival",
    anchor: "bahad1_intake",
    offsetDays: -1,
    enabled: true,
    title: "קליטה לבה״ד 1 — הנחיות הגעה",
    description: "יום לפני — לוודא שכל החיילים יודעים לאן להגיע ולהעביר להם את כל הפרטים וההנחיות.",
  },
  {
    key: "intake_day",
    anchor: "bahad1_intake",
    offsetDays: 0,
    enabled: true,
    title: "קליטה לבה״ד 1 — ביום הקליטה",
    description:
      "להכין טפסי שאלון רפואי וחתימות; לוודא שהחיילים ממלאים את המסמכים לפני הקליטה; רישום המגיעים; ציוד א׳ וציוד נוסף; לקבל את השאלונים הרפואיים; הפעילות המתוכננת.",
  },
  {
    key: "intake_aqua_allocations",
    anchor: "bahad1_intake",
    offsetDays: 1,
    enabled: true,
    title: "לשבת עם אקווה על ההקצאות של המחזור",
    description: "אחרי קליטה לבה״ד 1 — לשבת עם אקווה על ההקצאות של המחזור.",
  },
  {
    key: "intake_after",
    anchor: "bahad1_intake",
    offsetDays: 1,
    enabled: true,
    title: "קליטה לבה״ד 1 — אחרי הקליטה",
    description:
      "לוודא שהחיילים חתמו על הארכת שירות; להזין את תאריך השחרור המעודכן במערכות; להעביר את החיילים הרלוונטיים למדור בינוי.",
  },
];

export const PROCESS_TASK_RULE_DEFAULTS: readonly ProcessTaskRuleDef[] = DEFAULTS;

export function findProcessTaskDefault(key: string): ProcessTaskRuleDef | undefined {
  return DEFAULTS.find((rule) => rule.key === key);
}

export function processTaskTimingSentence(
  rule: Pick<ProcessTaskRuleSettings, "offsetDays">,
  anchorLabel: string,
): string {
  const days = Math.abs(rule.offsetDays);
  if (days === 0) return `ביום ${anchorLabel}`;
  const amount = days === 1 ? "יום אחד" : `${days} ימים`;
  return `${amount} ${rule.offsetDays < 0 ? "לפני" : "אחרי"} ${anchorLabel}`;
}
