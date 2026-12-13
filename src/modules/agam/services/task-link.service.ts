import { BaseService } from "@/services/base.service";
import { addDaysToDateKey } from "@/modules/agam/lib/notification-rules";
import type { AgamCycleScheduleKey, AgamLinkedTask } from "@/modules/agam/types";

const AGAM_PROJECT_NAME = "קצונה";

/** One process task per milestone per cycle (matched by title). */
const AUTO_TASKS: Partial<
  Record<AgamCycleScheduleKey, { title: string; description: string; dueOffsetDays: number }>
> = {
  hasbara: {
    title: "לבדוק מתכונת קורס קצינים ומגבלות שיבוץ",
    description: "אחרי כנס ההסברה — לבדוק את מתכונת קורס הקצינים ואם יש מגבלות שיבוץ.",
    dueOffsetDays: 1,
  },
  bahad1_intake: {
    title: "לשבת עם אקווה על ההקצאות של המחזור",
    description: "אחרי קליטה לבה״ד 1 — לשבת עם אקווה על ההקצאות של המחזור.",
    dueOffsetDays: 1,
  },
};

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
  }): Promise<AgamLinkedTask> {
    const subtopicId = await this.getAgamSubtopicId();
    if (!subtopicId) throw new Error("AGAM_SUBTOPIC_MISSING");
    const projectId = await this.ensureAgamProjectId(subtopicId);
    const cycleId = await this.resolveCycleId({
      candidate_id: input.candidate_id,
      cycle_id: input.cycle_id,
    });

    const db = this.getDb();
    await db`
      insert into user_subtopic_permissions (user_id, subtopic_id)
      values (${input.created_by}, ${subtopicId})
      on conflict do nothing
    `;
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
        ${input.created_by},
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
    await db`
      insert into task_assignees (task_id, user_id)
      values (${task.id}, ${input.created_by})
      on conflict do nothing
    `;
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
   * When a cycle schedule milestone gets a date, create the matching process task once.
   * Clearing the date does nothing — an existing task stays.
   */
  public async ensureForScheduleDate(input: {
    cycleId: string;
    key: AgamCycleScheduleKey;
    date: string | null;
    createdBy: string | null;
  }): Promise<AgamLinkedTask | null> {
    const def = AUTO_TASKS[input.key];
    if (!def || !input.date || !/^\d{4}-\d{2}-\d{2}$/.test(input.date)) return null;
    if (!input.createdBy) return null;

    const db = this.getDb();
    const existing = await db<Array<{ id: string }>>`
      select id from tasks
      where origin = 'agam'
        and agam_cycle_id = ${input.cycleId}
        and title = ${def.title}
      limit 1
    `;
    if (existing[0]) return this.getById(existing[0].id);

    return this.create({
      title: def.title,
      description: def.description,
      priority: "medium",
      due_date: addDaysToDateKey(input.date, def.dueOffsetDays),
      created_by: input.createdBy,
      cycle_id: input.cycleId,
    });
  }
}
