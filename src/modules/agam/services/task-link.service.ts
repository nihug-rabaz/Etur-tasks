import { BaseService } from "@/services/base.service";
import type { AgamLinkedTask } from "@/modules/agam/types";

const AGAM_PROJECT_NAME = "קצונה";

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

  /**
   * Create many cycle tasks in a fixed number of queries (not per task): one insert each for
   * permissions, tasks, task_subtopics and task_assignees. Returns the new ids in input order.
   */
  public async createManyForCycle(input: {
    cycleId: string;
    createdBy: string;
    assigneeIds: string[];
    tasks: Array<{ title: string; description: string | null; dueDate: string }>;
  }): Promise<string[]> {
    if (input.tasks.length === 0) return [];
    const subtopicId = await this.getAgamSubtopicId();
    if (!subtopicId) throw new Error("AGAM_SUBTOPIC_MISSING");
    const projectId = await this.ensureAgamProjectId(subtopicId);
    const assignees = input.assigneeIds.length ? [...new Set(input.assigneeIds)] : [input.createdBy];
    const users = [...new Set([input.createdBy, ...assignees])];
    const ids = input.tasks.map(() => crypto.randomUUID());
    const db = this.getDb();

    await db`
      insert into user_subtopic_permissions (user_id, subtopic_id)
      select u, ${subtopicId}::uuid from unnest(${users}::uuid[]) as u
      on conflict do nothing
    `;
    await db`
      insert into tasks (
        id, title, description, subtopic_id, project_id, assigned_to, created_by, priority, status, due_date,
        origin, agam_candidate_id, agam_cycle_id
      )
      select t.id, t.title, t.description, ${subtopicId}::uuid, ${projectId}::uuid, ${assignees[0]}::uuid,
        ${input.createdBy}::uuid, 'medium', 'in_progress', t.due_date, 'agam', null, ${input.cycleId}::uuid
      from unnest(
        ${ids}::uuid[],
        ${input.tasks.map((task) => task.title)}::text[],
        ${input.tasks.map((task) => task.description)}::text[],
        ${input.tasks.map((task) => task.dueDate)}::date[]
      ) as t(id, title, description, due_date)
    `;
    await db`
      insert into task_subtopics (task_id, subtopic_id)
      select id, ${subtopicId}::uuid from unnest(${ids}::uuid[]) as id
      on conflict do nothing
    `;
    await db`
      insert into task_assignees (task_id, user_id)
      select t, u from unnest(${ids}::uuid[]) as t cross join unnest(${assignees}::uuid[]) as u
      on conflict do nothing
    `;
    return ids;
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
}
