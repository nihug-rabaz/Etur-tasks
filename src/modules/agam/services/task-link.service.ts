import { BaseService } from "@/services/base.service";
import { addDaysToDateKey, israelDateKey } from "@/modules/agam/lib/notification-rules";
import { AgamOrgSettingsService } from "@/modules/agam/services/org-settings.service";
import type { AgamCycleScheduleKey, AgamLinkedTask } from "@/modules/agam/types";

const AGAM_PROJECT_NAME = "קצונה";

type AutoTaskDef = { title: string; description: string; dueOffsetDays: number };

/**
 * Process tasks for the process managers, created once per cycle (matched by title) when a
 * milestone gets a date. dueOffsetDays is relative to the milestone (negative = before).
 */
const AUTO_TASKS: Partial<Record<AgamCycleScheduleKey, AutoTaskDef[]>> = {
  hasbara: [
    {
      title: "כנס הסברה — שריון אולם ודוברים",
      description: "שבוע לפני הכנס — לשריין אולם רב-תכליתי ולשריין דוברים לכנס ההסברה.",
      dueOffsetDays: -7,
    },
    {
      title: "כנס הסברה — עדכון מפקדים ושלישות",
      description:
        "שבוע לפני הכנס — לשלוח מייל למפקדים ולשלישות עם תאריך הכנס ולעדכן בקבוצת הוואטסאפ של המפקדים. לשלוח בקבוצה את לוח הזמנים של הכנס (בקבצים האזרחיים).",
      dueOffsetDays: -7,
    },
    {
      title: "כנס הסברה — היערכות אחרונה",
      description:
        "יום לפני הכנס — לוודא שהכיבוד הוזמן; רולאפים, אל-בד ולוח זמנים מוכנים; המצגת מעודכנת ותקינה; קישור Google Forms למשוב מופיע במצגת ועובד; כל ההיערכות הלוגיסטית הושלמה.",
      dueOffsetDays: -1,
    },
    {
      title: "לבדוק מתכונת קורס קצינים ומגבלות שיבוץ",
      description: "אחרי כנס ההסברה — לבדוק את מתכונת קורס הקצינים ואם יש מגבלות שיבוץ.",
      dueOffsetDays: 1,
    },
    {
      title: "כנס הסברה — טבלת נוכחות",
      description: "יום אחרי הכנס — להכין טבלת נוכחות מסודרת של כל המשתתפים ולהזין אותם בטבלת המעקב המרכזית.",
      dueOffsetDays: 1,
    },
    {
      title: "כנס הסברה — המשך תהליך",
      description:
        "לעבור על המשובים ולהפיק רשימת חיילים שמעוניינים להמשיך, כולל המפקד הישיר וקצינת השלישות; לבקש מהפיקודים חוו״ד 870 וסכמ״ר סא״ל לנדרשים; לשלוח לחיילים את אוגדן ההכנה לקצונה.",
      dueOffsetDays: 1,
    },
  ],
  selection_day: [
    {
      title: "יום מיונים — שריונים וזימונים",
      description:
        "שבוע לפני — לשריין חדר הנצחה, דוברים ומעבירים; להוציא הוראת זימון למעבירים (אלעד ימ והרב עמר שלו) במערכת הזימונית.",
      dueOffsetDays: -7,
    },
    {
      title: "יום מיונים — עדכון מפקדים ומועמדים",
      description:
        "שבוע לפני — מייל למפקדים ולשלישות עם התאריך ועדכון בקבוצת המפקדים; לפתוח קבוצת וואטסאפ למועמדים ולשלוח בה את התאריך; לשלוח הנחיה לאיתור המתכונת הרפואית (תיק אישי במערכת אנשים ← ״מתכונת קק״צ״) והוראה לשליחת תוצאות בראור לפי המתכונת.",
      dueOffsetDays: -7,
    },
    {
      title: "יום מיונים — היערכות אחרונה",
      description:
        "יום לפני — כיבוד (קפה, עוגיות, מיץ, מים, חד״פ); מצגת מעודכנת למחזור; דינמיקות והדפסת חומרים (נאס״א, ציוד לגשר); תגי שם; לשלוח לחיילים את מקראות ישראל; לעדכן את שאלון הראיון האישי ולשלוח לגורמים; רולאפים וסידור החדר.",
      dueOffsetDays: -1,
    },
    {
      title: "יום מיונים — סיכום והמשך",
      description:
        "יום אחרי — לבקש מכל ממשיך את שמות קצינת השלישות, משקית השלישות והמפקד הישיר; לשלוח למפקדים ולקצינות השלישות סיכום של הממשיכים; למלא את פורמט הראיון; לעדכן את החיילים מי ממשיך (מומלץ בטלפון).",
      dueOffsetDays: 1,
    },
    {
      title: "יום מיונים — מבדקים וחוו״ד",
      description:
        "לקבל ממדור מבדק את תאריך המבדקים והקצאות המועמדים; לאסוף מהמפקדים את חוו״ד 870; למתכונת 1/2 עם דפ״ר מתחת ל-50 — לקבל אישור למבדק נעמ״בק.",
      dueOffsetDays: 1,
    },
  ],
  prep_day: [
    {
      title: "יום מכין — שריונים וזימונים",
      description:
        "שבוע לפני — לשריין חדר הנצחה, דוברים ומעבירים; להוציא הוראת זימון למעבירים (אלעד ימ ועמר שלו) במערכת הזימונית.",
      dueOffsetDays: -7,
    },
    {
      title: "יום מכין — עדכון מפקדים ומועמדים",
      description:
        "שבוע לפני — מייל למפקדים ולשלישות ועדכון בקבוצת המפקדים; לשלוח לחיילים את נושאי המצגות (5 דקות), את התאריך ולוח הזמנים, ואת המועדים לבראור נוסף.",
      dueOffsetDays: -7,
    },
    {
      title: "יום מכין — היערכות אחרונה",
      description:
        "יום לפני — מצגת מוכנה ומעודכנת; דינמיקות (נאס״א, עיגולים בדשא, מגבות, מספרים וציוד); מבחני מקראות ישראל ונשק להדפסה כולל תשובונים; תגי שם; כיבוד; רולאפים וסידור החדר.",
      dueOffsetDays: -1,
    },
    {
      title: "יום מכין — הכנה למבדקים",
      description:
        "להודיע בקבוצת החיילים על הנהלים ותאריך המבדקים; לאסוף מכל מועמד שם מלא, מ״א, ת״ז, מייל אזרחי וטלפון; לשלוח רשימת מועמדים למדור מבדק (מייל אזרחי) ולקצינה ולחיילת במדור (מייל צבאי) — עד יום רביעי שלפני המבדקים.",
      dueOffsetDays: 1,
    },
  ],
  smach_start: [
    {
      title: "לקבוע ראיונות עם רע״ן משא״ן",
      description: "בזמן הסמ״ח — לקבוע למועמדים ראיונות עם רע״ן משא״ן ולעדכן את התאריך בציר הזמן של המחזור.",
      dueOffsetDays: 0,
    },
  ],
  raan_interviews: [
    {
      title: "להחתים על הארכת שירות",
      description: "ביום הראיונות עם רע״ן משא״ן — להחתים את החיילים על הארכת שירות.",
      dueOffsetDays: 0,
    },
  ],
  bahad1_intake: [
    {
      title: "קליטה לבה״ד 1 — הנחיות הגעה",
      description: "יום לפני — לוודא שכל החיילים יודעים לאן להגיע ולהעביר להם את כל הפרטים וההנחיות.",
      dueOffsetDays: -1,
    },
    {
      title: "קליטה לבה״ד 1 — ביום הקליטה",
      description:
        "להכין טפסי שאלון רפואי וחתימות; לוודא שהחיילים ממלאים את המסמכים לפני הקליטה; רישום המגיעים; ציוד א׳ וציוד נוסף; לקבל את השאלונים הרפואיים; הפעילות המתוכננת.",
      dueOffsetDays: 0,
    },
    {
      title: "לשבת עם אקווה על ההקצאות של המחזור",
      description: "אחרי קליטה לבה״ד 1 — לשבת עם אקווה על ההקצאות של המחזור.",
      dueOffsetDays: 1,
    },
    {
      title: "קליטה לבה״ד 1 — אחרי הקליטה",
      description:
        "לוודא שהחיילים חתמו על הארכת שירות; להזין את תאריך השחרור המעודכן במערכות; להעביר את החיילים הרלוונטיים למדור בינוי.",
      dueOffsetDays: 1,
    },
  ],
};

/** Schedule keys that create process tasks when they get a date. */
export const AUTO_TASK_SCHEDULE_KEYS = Object.keys(AUTO_TASKS) as AgamCycleScheduleKey[];

export class AgamTaskLinkService extends BaseService {
  private async getAgamSubtopicId(): Promise<string | null> {
    const db = this.getDb();
    const rows = await db<Array<{ id: string }>>`
      select s.id
      from subtopics s
      join domains d on d.id = s.domain_id
      where s.name in ('קצינים', 'איתור קצונה')
         or (d.slug = 'recruitment' and s.name = 'Candidates')
      order by case
        when s.name = 'קצינים' then 0
        when s.name = 'איתור קצונה' then 1
        else 2
      end
      limit 1
    `;
    return rows[0]?.id ?? null;
  }

  private async ensureAgamProjectId(subtopicId: string): Promise<string | null> {
    const db = this.getDb();
    const existing = await db<Array<{ id: string }>>`
      select id from projects
      where subtopic_id = ${subtopicId} and name = ${AGAM_PROJECT_NAME}
      order by created_at asc
      limit 1
    `;
    if (existing[0]?.id) return existing[0].id;

    const created = await db<Array<{ id: string }>>`
      insert into projects (name, description, subtopic_id, status)
      values (${AGAM_PROJECT_NAME}, 'משימות אפליקציית קצינים', ${subtopicId}, 'active')
      returning id
    `;
    return created[0]?.id ?? null;
  }

  private async resolveCycleId(input: {
    candidate_id?: string | null;
    cycle_id?: string | null;
  }): Promise<string | null> {
    if (input.cycle_id) return input.cycle_id;
    if (!input.candidate_id) return null;
    const db = this.getDb();
    const rows = await db<Array<{ cycle_id: string | null }>>`
      select cycle_id from agam_candidates where id = ${input.candidate_id} limit 1
    `;
    return rows[0]?.cycle_id ?? null;
  }

  public async list(input: {
    candidateId?: string | null;
    cycleId?: string | null;
    includeGeneral?: boolean;
  }): Promise<AgamLinkedTask[]> {
    const db = this.getDb();
    const candidateId = input.candidateId ?? null;
    const cycleId = input.cycleId ?? null;
    const includeGeneral = Boolean(input.includeGeneral);
    return db<AgamLinkedTask[]>`
      select
        t.id, t.title, t.description, t.priority, t.status, t.due_date,
        t.created_by, t.agam_candidate_id, t.agam_cycle_id, c.name as cycle_name, t.created_at, t.updated_at
      from tasks t
      left join agam_cycles c on c.id = t.agam_cycle_id
      where t.origin = 'agam'
        and (${candidateId}::uuid is null or agam_candidate_id = ${candidateId}::uuid)
        and (${cycleId}::uuid is null or agam_cycle_id = ${cycleId}::uuid)
        and (not ${includeGeneral}::boolean or agam_candidate_id is null)
      order by t.status asc, t.due_date asc nulls last, t.created_at desc
    `;
  }

  public async create(input: {
    title: string;
    description?: string | null;
    priority: "low" | "medium" | "high";
    due_date?: string | null;
    created_by: string;
    candidate_id?: string | null;
    cycle_id?: string | null;
    /** Defaults to the creator. */
    assignee_ids?: string[];
  }): Promise<AgamLinkedTask> {
    const subtopicId = await this.getAgamSubtopicId();
    if (!subtopicId) throw new Error("AGAM_SUBTOPIC_MISSING");
    const projectId = await this.ensureAgamProjectId(subtopicId);
    const cycleId = await this.resolveCycleId({
      candidate_id: input.candidate_id,
      cycle_id: input.cycle_id,
    });

    const assignees = input.assignee_ids?.length ? [...new Set(input.assignee_ids)] : [input.created_by];
    const db = this.getDb();
    for (const userId of new Set([input.created_by, ...assignees])) {
      await db`
        insert into user_subtopic_permissions (user_id, subtopic_id)
        values (${userId}, ${subtopicId})
        on conflict do nothing
      `;
    }
    const rows = await db<AgamLinkedTask[]>`
      insert into tasks (
        title, description, subtopic_id, project_id, assigned_to, created_by, priority, status, due_date,
        origin, agam_candidate_id, agam_cycle_id
      )
      values (
        ${input.title},
        ${input.description ?? null},
        ${subtopicId},
        ${projectId},
        ${assignees[0]},
        ${input.created_by},
        ${input.priority},
        'in_progress',
        ${input.due_date ?? null},
        'agam',
        ${input.candidate_id ?? null},
        ${cycleId}
      )
      returning id, title, description, priority, status, due_date, created_by, agam_candidate_id, agam_cycle_id, created_at, updated_at
    `;
    const task = rows[0];
    await db`
      insert into task_subtopics (task_id, subtopic_id)
      values (${task.id}, ${subtopicId})
      on conflict do nothing
    `;
    for (const userId of assignees) {
      await db`
        insert into task_assignees (task_id, user_id)
        values (${task.id}, ${userId})
        on conflict do nothing
      `;
    }
    return task;
  }

  public async updateStatus(id: string, status: "in_progress" | "completed"): Promise<void> {
    const db = this.getDb();
    await db`
      update tasks set status = ${status}, updated_at = now()
      where id = ${id} and origin = 'agam'
    `;
  }

  public async getById(id: string): Promise<AgamLinkedTask | null> {
    const db = this.getDb();
    const rows = await db<AgamLinkedTask[]>`
      select
        id, title, description, priority, status, due_date,
        created_by, agam_candidate_id, agam_cycle_id, created_at, updated_at
      from tasks
      where id = ${id} and origin = 'agam'
      limit 1
    `;
    return rows[0] ?? null;
  }

  public async update(input: {
    id: string;
    title?: string;
    description?: string | null;
    priority?: "low" | "medium" | "high";
    due_date?: string | null;
    status?: "in_progress" | "completed";
  }): Promise<AgamLinkedTask | null> {
    const existing = await this.getById(input.id);
    if (!existing) return null;
    const db = this.getDb();
    const rows = await db<AgamLinkedTask[]>`
      update tasks set
        title = ${input.title ?? existing.title},
        description = ${input.description !== undefined ? input.description : existing.description},
        priority = ${input.priority ?? existing.priority},
        due_date = ${input.due_date !== undefined ? input.due_date : existing.due_date},
        status = ${input.status ?? existing.status},
        updated_at = now()
      where id = ${input.id} and origin = 'agam'
      returning id, title, description, priority, status, due_date, created_by, agam_candidate_id, agam_cycle_id, created_at, updated_at
    `;
    return rows[0] ?? null;
  }

  public async delete(id: string): Promise<void> {
    const db = this.getDb();
    await db`delete from tasks where id = ${id} and origin = 'agam'`;
  }

  /**
   * When a cycle schedule milestone gets a date, create its process tasks once each (by title),
   * assigned to the process managers (or the actor when none are set). Tasks whose due date has
   * already passed are skipped. Clearing or moving the date leaves existing tasks as they are.
   */
  public async ensureForScheduleDate(input: {
    cycleId: string;
    key: AgamCycleScheduleKey;
    date: string | null;
    createdBy: string | null;
  }): Promise<AgamLinkedTask[]> {
    const defs = AUTO_TASKS[input.key];
    if (!defs?.length || !input.date || !/^\d{4}-\d{2}-\d{2}$/.test(input.date)) return [];
    if (!input.createdBy) return [];

    const db = this.getDb();
    const existing = await db<Array<{ title: string }>>`
      select title from tasks
      where origin = 'agam'
        and agam_cycle_id = ${input.cycleId}
        and title = any(${defs.map((def) => def.title)})
    `;
    const existingTitles = new Set(existing.map((row) => row.title));
    const managers = await new AgamOrgSettingsService().getProcessManagerIds().catch(() => []);
    const today = israelDateKey(new Date());

    const created: AgamLinkedTask[] = [];
    for (const def of defs) {
      if (existingTitles.has(def.title)) continue;
      const due = addDaysToDateKey(input.date, def.dueOffsetDays);
      if (due < today) continue;
      created.push(
        await this.create({
          title: def.title,
          description: def.description,
          priority: "medium",
          due_date: due,
          created_by: input.createdBy,
          cycle_id: input.cycleId,
          assignee_ids: managers,
        }),
      );
    }
    return created;
  }
}
