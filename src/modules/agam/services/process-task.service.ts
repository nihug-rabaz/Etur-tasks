import { BaseService } from "@/services/base.service";
import { CYCLE_SCHEDULE_FIELDS, normalizeCycleSchedule } from "@/modules/agam/lib/cycle-schedule";
import { addDaysToDateKey, israelDateKey } from "@/modules/agam/lib/notification-rules";
import {
  PROCESS_TASK_RULE_DEFAULTS,
  findProcessTaskDefault,
  type ProcessTaskRuleConfig,
  type ProcessTaskRuleDef,
  type ProcessTaskRuleSettings,
} from "@/modules/agam/lib/process-task-rules";
import { AgamOrgSettingsService } from "@/modules/agam/services/org-settings.service";
import { AgamTaskLinkService } from "@/modules/agam/services/task-link.service";
import type { AgamCycleScheduleKey, AgamLinkedTask } from "@/modules/agam/types";

type RuleRow = {
  key: string;
  enabled: boolean;
  anchor: AgamCycleScheduleKey;
  offset_days: number;
  title: string;
  description: string | null;
};

function toDef(base: ProcessTaskRuleDef, row: RuleRow | undefined): ProcessTaskRuleDef {
  if (!row) return { ...base };
  return {
    ...base,
    enabled: row.enabled,
    anchor: row.anchor,
    offsetDays: row.offset_days,
    title: row.title,
    description: row.description ?? "",
  };
}

/** Manager process tasks: one task per enabled rule per cycle, created when its milestone gets a date. */
export class AgamProcessTaskService extends BaseService {
  private async loadRows(): Promise<Map<string, RuleRow>> {
    const db = this.getDb();
    try {
      const rows = await db<RuleRow[]>`select * from agam_process_task_rules`;
      return new Map(rows.map((row) => [row.key, row]));
    } catch {
      // Before migration 0075 the table is missing — fall back to the built-in defaults.
      return new Map();
    }
  }

  private async rules(): Promise<ProcessTaskRuleDef[]> {
    const rows = await this.loadRows();
    return PROCESS_TASK_RULE_DEFAULTS.map((base) => toDef(base, rows.get(base.key)));
  }

  public async listConfigs(): Promise<ProcessTaskRuleConfig[]> {
    const db = this.getDb();
    const [rows, created] = await Promise.all([
      this.loadRows(),
      db<{ rule_key: string; n: number }[]>`
        select rule_key, count(*)::int as n from agam_process_task_links group by rule_key
      `.catch(() => [] as { rule_key: string; n: number }[]),
    ]);
    const createdBy = new Map(created.map((row) => [row.rule_key, row.n]));
    return PROCESS_TASK_RULE_DEFAULTS.map((base) => ({
      ...toDef(base, rows.get(base.key)),
      createdCount: createdBy.get(base.key) ?? 0,
      customized: rows.has(base.key),
    }));
  }

  public async saveRule(key: string, patch: Partial<ProcessTaskRuleSettings>): Promise<ProcessTaskRuleDef | null> {
    const base = findProcessTaskDefault(key);
    if (!base) return null;
    const rows = await this.loadRows();
    const defined = Object.fromEntries(Object.entries(patch).filter(([, value]) => value !== undefined));
    const merged: ProcessTaskRuleDef = { ...toDef(base, rows.get(key)), ...defined };
    const db = this.getDb();
    await db`
      insert into agam_process_task_rules (key, enabled, anchor, offset_days, title, description, updated_at)
      values (${key}, ${merged.enabled}, ${merged.anchor}, ${merged.offsetDays}, ${merged.title}, ${merged.description || null}, now())
      on conflict (key) do update set
        enabled = excluded.enabled,
        anchor = excluded.anchor,
        offset_days = excluded.offset_days,
        title = excluded.title,
        description = excluded.description,
        updated_at = now()
    `;
    return merged;
  }

  public async resetRule(key: string): Promise<void> {
    const db = this.getDb();
    await db`delete from agam_process_task_rules where key = ${key}`;
  }

  /**
   * A milestone got a date: create each enabled rule anchored on it, once per cycle, assigned to the
   * process managers (or the actor when none are set). Past-due tasks are skipped. Moving or clearing
   * the date leaves existing tasks as they are.
   */
  public async ensureForScheduleDate(input: {
    cycleId: string;
    key: AgamCycleScheduleKey;
    date: string | null;
    createdBy: string | null;
  }): Promise<AgamLinkedTask[]> {
    if (!input.date || !/^\d{4}-\d{2}-\d{2}$/.test(input.date) || !input.createdBy) return [];
    const rules = (await this.rules()).filter((rule) => rule.enabled && rule.anchor === input.key);
    if (rules.length === 0) return [];

    const db = this.getDb();
    const linked = await db<{ rule_key: string }[]>`
      select rule_key from agam_process_task_links
      where cycle_id = ${input.cycleId} and rule_key = any(${rules.map((rule) => rule.key)})
    `;
    const done = new Set(linked.map((row) => row.rule_key));
    const managers = await new AgamOrgSettingsService().getProcessManagerIds().catch(() => []);
    const today = israelDateKey(new Date());
    const tasks = new AgamTaskLinkService();

    const created: AgamLinkedTask[] = [];
    for (const rule of rules) {
      if (done.has(rule.key)) continue;
      const due = addDaysToDateKey(input.date, rule.offsetDays);
      if (due < today) continue;
      const task = await tasks.create({
        title: rule.title,
        description: rule.description || null,
        priority: "medium",
        due_date: due,
        created_by: input.createdBy,
        cycle_id: input.cycleId,
        assignee_ids: managers,
      });
      await db`
        insert into agam_process_task_links (cycle_id, rule_key, task_id)
        values (${input.cycleId}, ${rule.key}, ${task.id})
        on conflict do nothing
      `;
      created.push(task);
    }
    return created;
  }

  /**
   * Reset a cycle's manager tasks: delete its open process tasks, then create the current enabled
   * rules for every milestone that has a date (past-due ones are skipped, as usual). Completed tasks
   * stay, and a rule whose task was completed is not created again.
   */
  public async resetCycle(cycleId: string, actorId: string): Promise<{ removed: number; created: number } | null> {
    const db = this.getDb();
    const cycles = await db<{ schedule: Record<string, string | null> | null }[]>`
      select schedule from agam_cycles where id = ${cycleId} and deleted_at is null limit 1
    `;
    if (!cycles[0]) return null;

    const removed = await db<{ id: string }[]>`
      delete from tasks
      where id in (
        select l.task_id from agam_process_task_links l
        join tasks t on t.id = l.task_id
        where l.cycle_id = ${cycleId} and t.status <> 'completed'
      )
      returning id
    `;

    const schedule = normalizeCycleSchedule(cycles[0].schedule);
    let created = 0;
    for (const { key } of CYCLE_SCHEDULE_FIELDS) {
      const date = schedule[key] ?? null;
      if (!date) continue;
      created += (await this.ensureForScheduleDate({ cycleId, key, date, createdBy: actorId })).length;
    }
    return { removed: removed.length, created };
  }

  /**
   * Process managers changed: open process tasks move to the new managers. Completed tasks keep
   * their assignees. An empty list leaves every task as it is.
   */
  public async reassignOpenTasks(managerIds: string[]): Promise<number> {
    const ids = [...new Set(managerIds)];
    if (ids.length === 0) return 0;
    const db = this.getDb();
    const open = await db<{ id: string; subtopic_id: string | null }[]>`
      select t.id, t.subtopic_id
      from agam_process_task_links l
      join tasks t on t.id = l.task_id
      where t.status <> 'completed'
    `;
    if (open.length === 0) return 0;
    const taskIds = open.map((row) => row.id);
    const subtopics = [...new Set(open.map((row) => row.subtopic_id).filter(Boolean) as string[])];

    for (const subtopicId of subtopics) {
      for (const userId of ids) {
        await db`
          insert into user_subtopic_permissions (user_id, subtopic_id)
          values (${userId}, ${subtopicId})
          on conflict do nothing
        `;
      }
    }
    await db`
      delete from task_assignees
      where task_id = any(${taskIds}::uuid[]) and not (user_id = any(${ids}::uuid[]))
    `;
    await db`
      insert into task_assignees (task_id, user_id)
      select t.task_id, u.user_id
      from unnest(${taskIds}::uuid[]) as t(task_id)
      cross join unnest(${ids}::uuid[]) as u(user_id)
      on conflict do nothing
    `;
    await db`
      update tasks set assigned_to = ${ids[0]}, updated_at = now()
      where id = any(${taskIds}::uuid[])
    `;
    return taskIds.length;
  }
}
