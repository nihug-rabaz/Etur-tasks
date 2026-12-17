import { BaseService } from "@/services/base.service";
import { generateCycleInviteSlug } from "@/modules/agam/lib/cycle-invite";
import { CYCLE_SCHEDULE_FIELDS, normalizeCycleSchedule } from "@/modules/agam/lib/cycle-schedule";
import { normalizeExamOpenings } from "@/modules/agam/lib/exam-openings";
import {
  YEARBOOK_MONTHS,
  cycleMonthNumber,
  yearbookCycleDate,
} from "@/modules/agam/lib/yearbook-months";
import type {
  AgamCandidate,
  AgamCycle,
  AgamCycleSchedule,
  AgamCycleScheduleKey,
  AgamCycleStageBoard,
  AgamDayEvaluation,
  AgamDocument,
  AgamInterview,
  AgamPrepDayEvaluation,
  AgamRankingRow,
  AgamSmachEvaluation,
  AgamTrashedYear,
} from "@/modules/agam/types";

export class AgamCycleService extends BaseService {
  public async list(archived = false): Promise<AgamCycle[]> {
    const db = this.getDb();
    return db<AgamCycle[]>`
      select
        c.*,
        coalesce(
          (select count(*)::int from agam_candidates cand where cand.cycle_id = c.id and cand.archived = false),
          0
        ) as candidate_count
      from agam_cycles c
      where c.archived = ${archived}
        and c.deleted_at is null
      order by c.cycle_date desc, c.created_at desc
    `;
  }

  public async getById(id: string): Promise<AgamCycle | null> {
    const db = this.getDb();
    const rows = await db<AgamCycle[]>`
      select
        c.*,
        coalesce(
          (select count(*)::int from agam_candidates cand where cand.cycle_id = c.id and cand.archived = false),
          0
        ) as candidate_count
      from agam_cycles c
      where c.id = ${id}
        and c.deleted_at is null
      limit 1
    `;
    return rows[0] ?? null;
  }

  public async getByInviteSlug(slug: string): Promise<AgamCycle | null> {
    const normalized = slug.trim();
    if (!normalized) return null;
    const db = this.getDb();
    const rows = await db<AgamCycle[]>`
      select
        c.*,
        coalesce(
          (select count(*)::int from agam_candidates cand where cand.cycle_id = c.id and cand.archived = false),
          0
        ) as candidate_count
      from agam_cycles c
      where c.invite_slug = ${normalized}
        and c.deleted_at is null
      limit 1
    `;
    return rows[0] ?? null;
  }

  private async insertWithSlug(input: {
    name: string;
    cycle_date: string;
    cohort_year?: number | null;
    notes?: string | null;
    schedule?: AgamCycleSchedule | null;
    created_by_id?: string | null;
  }): Promise<AgamCycle> {
    const db = this.getDb();
    const schedule = JSON.stringify(normalizeCycleSchedule(input.schedule));
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const inviteSlug = generateCycleInviteSlug();
      try {
        const rows = await db<AgamCycle[]>`
          insert into agam_cycles (name, cycle_date, cohort_year, notes, schedule, created_by_id, invite_slug)
          values (
            ${input.name},
            ${input.cycle_date},
            ${input.cohort_year ?? null},
            ${input.notes ?? null},
            ${schedule}::text::jsonb,
            ${input.created_by_id ?? null},
            ${inviteSlug}
          )
          returning *
        `;
        return { ...rows[0], candidate_count: 0 };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (!message.toLowerCase().includes("invite_slug") || attempt === 5) throw error;
      }
    }
    throw new Error("Failed to allocate invite slug");
  }

  public async create(input: {
    name: string;
    cycle_date: string;
    cohort_year?: number | null;
    notes?: string | null;
    schedule?: AgamCycleSchedule | null;
    created_by_id?: string | null;
  }): Promise<AgamCycle> {
    return this.insertWithSlug(input);
  }

  /**
   * Ensures the four fixed month cycles (Feb / May / Aug / Nov) exist for a cohort year.
   * Returns newly created cycles only.
   */
  public async ensureYearbookMonths(
    cohortYear: number,
    createdById?: string | null,
  ): Promise<AgamCycle[]> {
    if (!Number.isInteger(cohortYear) || cohortYear < 2000 || cohortYear > 2100) {
      return [];
    }
    const db = this.getDb();
    const existing = await db<AgamCycle[]>`
      select c.*
      from agam_cycles c
      where c.archived = false
        and c.cohort_year = ${cohortYear}
    `;
    // Only seed an empty yearbook; once any cycle exists, deleted months must stay deleted.
    if (existing.length > 0) return [];
    const covered = new Set(
      existing
        .map((cycle) => cycleMonthNumber(cycle.cycle_date))
        .filter((month): month is number => month != null && YEARBOOK_MONTHS.some((slot) => slot.month === month)),
    );
    const created: AgamCycle[] = [];
    for (const slot of YEARBOOK_MONTHS) {
      if (covered.has(slot.month)) continue;
      const named = existing.find((cycle) => cycle.name === slot.name);
      if (named) {
        covered.add(slot.month);
        continue;
      }
      created.push(
        await this.insertWithSlug({
          name: slot.name,
          cycle_date: yearbookCycleDate(cohortYear, slot.month),
          cohort_year: cohortYear,
          created_by_id: createdById,
        }),
      );
      covered.add(slot.month);
    }
    return created;
  }

  public async setScheduleDate(
    id: string,
    key: AgamCycleScheduleKey,
    date: string | null,
    actorId?: string | null,
  ): Promise<AgamCycle | null> {
    const existing = await this.getById(id);
    if (!existing) return null;
    const previous = normalizeCycleSchedule(existing.schedule)[key] ?? null;
    const schedule = JSON.stringify(normalizeCycleSchedule({ ...normalizeCycleSchedule(existing.schedule), [key]: date }));
    const db = this.getDb();
    await db`update agam_cycles set schedule = ${schedule}::text::jsonb, updated_at = now() where id = ${id}`;
    const updated = await this.getById(id);
    if (updated && date && date !== previous) {
      const { AgamProcessTaskService } = await import("@/modules/agam/services/process-task.service");
      await new AgamProcessTaskService()
        .ensureForScheduleDate({
          cycleId: id,
          key,
          date,
          createdBy: actorId ?? existing.created_by_id ?? null,
        })
        .catch((error) => console.error("[agam] auto task for schedule failed:", key, error));
    }
    return updated;
  }

  /** Merge exam open-date overrides; a null value clears the override (back to the prep day). */
  public async setExamOpenings(id: string, patch: Record<string, string | null>): Promise<AgamCycle | null> {
    const existing = await this.getById(id);
    if (!existing) return null;
    const merged: Record<string, string | null> = { ...normalizeExamOpenings(existing.exam_openings), ...patch };
    const openings = JSON.stringify(normalizeExamOpenings(merged));
    const db = this.getDb();
    await db`update agam_cycles set exam_openings = ${openings}::text::jsonb, updated_at = now() where id = ${id}`;
    return this.getById(id);
  }

  public async rotateInviteSlug(id: string): Promise<AgamCycle | null> {
    const existing = await this.getById(id);
    if (!existing) return null;
    const db = this.getDb();
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const inviteSlug = generateCycleInviteSlug();
      try {
        const rows = await db<AgamCycle[]>`
          update agam_cycles
          set invite_slug = ${inviteSlug}, updated_at = now()
          where id = ${id}
          returning *
        `;
        if (!rows[0]) return null;
        return this.getById(id);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (!message.toLowerCase().includes("invite_slug") || attempt === 5) throw error;
      }
    }
    throw new Error("Failed to rotate invite slug");
  }

  public async update(
    id: string,
    input: Partial<{
      name: string;
      cycle_date: string;
      cohort_year: number | null;
      notes: string | null;
      archived: boolean;
      schedule: AgamCycleSchedule;
    }>,
    actorId?: string | null,
  ): Promise<AgamCycle | null> {
    const existing = await this.getById(id);
    if (!existing) return null;
    const db = this.getDb();
    const previousSchedule = normalizeCycleSchedule(existing.schedule);
    const nextSchedule = normalizeCycleSchedule(input.schedule ?? existing.schedule);
    const schedule = JSON.stringify(nextSchedule);
    const rows = await db<AgamCycle[]>`
      update agam_cycles set
        name = ${input.name ?? existing.name},
        cycle_date = ${input.cycle_date ?? existing.cycle_date},
        cohort_year = ${input.cohort_year !== undefined ? input.cohort_year : existing.cohort_year},
        notes = ${input.notes !== undefined ? input.notes : existing.notes},
        archived = ${input.archived !== undefined ? input.archived : existing.archived},
        schedule = ${schedule}::text::jsonb,
        updated_at = now()
      where id = ${id}
      returning *
    `;
    const updated = rows[0] ? await this.getById(id) : null;
    if (updated && input.schedule) {
      const { AgamProcessTaskService } = await import("@/modules/agam/services/process-task.service");
      const tasks = new AgamProcessTaskService();
      const actor = actorId ?? existing.created_by_id ?? null;
      for (const { key } of CYCLE_SCHEDULE_FIELDS) {
        const next = nextSchedule[key] ?? null;
        const prev = previousSchedule[key] ?? null;
        if (next && next !== prev) {
          await tasks
            .ensureForScheduleDate({ cycleId: id, key, date: next, createdBy: actor })
            .catch((error) => console.error("[agam] auto task for schedule failed:", key, error));
        }
      }
    }
    return updated;
  }

  public async setArchived(id: string, archived: boolean): Promise<boolean> {
    const db = this.getDb();
    const rows = await db<{ id: string }[]>`
      update agam_cycles
      set archived = ${archived}, updated_at = now()
      where id = ${id}
      returning id
    `;
    if (archived) {
      await db`
        update agam_candidates
        set archived = true, updated_at = now()
        where cycle_id = ${id}
      `;
    }
    return rows.length > 0;
  }

  /** True when any cycle of this yearbook sits in the recycle bin. */
  public async hasTrashedYear(year: number): Promise<boolean> {
    const db = this.getDb();
    const rows = await db<{ id: string }[]>`
      select id from agam_cycles where cohort_year = ${year} and deleted_at is not null limit 1
    `;
    return rows.length > 0;
  }

  /** Soft-delete a whole yearbook: its cycles disappear everywhere until restored. */
  public async trashYear(year: number): Promise<number> {
    const db = this.getDb();
    const rows = await db<{ id: string }[]>`
      update agam_cycles
      set deleted_at = now(), updated_at = now()
      where cohort_year = ${year} and archived = false and deleted_at is null
      returning id
    `;
    return rows.length;
  }

  public async restoreYear(year: number): Promise<number> {
    const db = this.getDb();
    const rows = await db<{ id: string }[]>`
      update agam_cycles
      set deleted_at = null, updated_at = now()
      where cohort_year = ${year} and deleted_at is not null
      returning id
    `;
    return rows.length;
  }

  /** Permanently remove a trashed yearbook. Its candidates are kept, just left without a cycle. */
  public async purgeYear(year: number): Promise<number> {
    const db = this.getDb();
    const ids = (
      await db<{ id: string }[]>`
        select id from agam_cycles where cohort_year = ${year} and deleted_at is not null
      `
    ).map((row) => row.id);
    if (ids.length === 0) return 0;
    await db`
      update agam_candidates set cycle_id = null, cycle_rank = null, updated_at = now()
      where cycle_id = any(${ids}::uuid[])
    `;
    await db`delete from agam_cycles where id = any(${ids}::uuid[])`;
    return ids.length;
  }

  public async listTrashedYears(): Promise<AgamTrashedYear[]> {
    const db = this.getDb();
    const rows = await db<
      Array<{
        id: string;
        name: string;
        cycle_date: string;
        cohort_year: number | null;
        deleted_at: string;
        candidate_count: number;
      }>
    >`
      select c.id, c.name, c.cycle_date, c.cohort_year, c.deleted_at,
        (select count(*)::int from agam_candidates cand where cand.cycle_id = c.id and cand.archived = false) as candidate_count
      from agam_cycles c
      where c.deleted_at is not null
      order by c.cohort_year desc nulls last, c.cycle_date asc
    `;
    const byYear = new Map<number, AgamTrashedYear>();
    for (const row of rows) {
      if (row.cohort_year == null) continue;
      const entry = byYear.get(row.cohort_year) ?? {
        year: row.cohort_year,
        deleted_at: row.deleted_at,
        candidate_count: 0,
        cycles: [],
      };
      if (new Date(row.deleted_at).getTime() > new Date(entry.deleted_at).getTime()) entry.deleted_at = row.deleted_at;
      entry.candidate_count += row.candidate_count;
      entry.cycles.push({
        id: row.id,
        name: row.name,
        cycle_date: row.cycle_date,
        candidate_count: row.candidate_count,
      });
      byYear.set(row.cohort_year, entry);
    }
    return [...byYear.values()];
  }

  public async delete(id: string): Promise<boolean> {
    const db = this.getDb();
    await db`update agam_candidates set cycle_id = null, updated_at = now() where cycle_id = ${id}`;
    const rows = await db<{ id: string }[]>`
      delete from agam_cycles where id = ${id} returning id
    `;
    return rows.length > 0;
  }

  public async listCandidates(cycleId: string): Promise<AgamCandidate[]> {
    const db = this.getDb();
    return db<AgamCandidate[]>`
      select cand.*, c.name as cycle_name, nullif(c.schedule->>'bahad1_intake', '') as cycle_bahad1_date
      from agam_candidates cand
      left join agam_cycles c on c.id = cand.cycle_id
      where cand.cycle_id = ${cycleId}
      order by cand.full_name
    `;
  }

  public async assignCandidates(cycleId: string, candidateIds: string[]): Promise<number> {
    if (candidateIds.length === 0) return 0;
    const db = this.getDb();
    const rows = await db<{ id: string }[]>`
      update agam_candidates
      set cycle_id = ${cycleId},
        cycle_rank = case when cycle_id is distinct from ${cycleId} then null else cycle_rank end,
        updated_at = now()
      where id = any(${candidateIds}::uuid[])
        and archived = false
      returning id
    `;
    return rows.length;
  }

  public async unassignCandidate(cycleId: string, candidateId: string): Promise<boolean> {
    const db = this.getDb();
    const rows = await db<{ id: string }[]>`
      update agam_candidates
      set cycle_id = null, cycle_rank = null, updated_at = now()
      where id = ${candidateId} and cycle_id = ${cycleId}
      returning id
    `;
    return rows.length > 0;
  }

  public async listRanking(cycleId: string): Promise<AgamRankingRow[]> {
    const db = this.getDb();
    return db<AgamRankingRow[]>`
      select
        cand.id, cand.full_name, cand.personal_number, cand.status, cand.planning_index, cand.dapar,
        cand.cycle_rank, cand.rank_color,
        (
          select round(avg(coalesce(ev.final_score, ev.weighted_score))::numeric, 1)::float
          from agam_day_evaluations ev where ev.candidate_id = cand.id
        ) as day_average,
        (
          select round(avg((
            select avg(v) from unnest(array[pd.mikra_score, pd.weapon_score, pd.conversation_score, pd.social_dynamics_score]) v
          ))::numeric, 1)::float
          from agam_preparation_day_evaluations pd where pd.candidate_id = cand.id
        ) as prep_average,
        (
          select round(avg(sm.weighted_score)::numeric, 1)::float
          from agam_smach_evaluations sm where sm.candidate_id = cand.id
        ) as smach_average
      from agam_candidates cand
      where cand.cycle_id = ${cycleId}
      order by cand.cycle_rank nulls last, cand.full_name
    `;
  }

  /** Ranks candidates 1..n in the given order; candidates left out lose their rank. */
  public async saveRanking(cycleId: string, orderedIds: string[]): Promise<void> {
    const db = this.getDb();
    const ranks = orderedIds.map((_, index) => index + 1);
    await db`
      update agam_candidates cand
      set cycle_rank = ranked.rank, updated_at = now()
      from (
        select unnest(${orderedIds}::uuid[]) as id, unnest(${ranks}::int[]) as rank
      ) ranked
      where cand.id = ranked.id and cand.cycle_id = ${cycleId}
    `;
    await db`
      update agam_candidates
      set cycle_rank = null, updated_at = now()
      where cycle_id = ${cycleId}
        and cycle_rank is not null
        and not (id = any(${orderedIds}::uuid[]))
    `;
  }

  /** Every stage's raw evaluations for the cycle's active candidates, for the dashboard stage tabs. */
  public async stageBoard(cycleId: string): Promise<AgamCycleStageBoard> {
    const db = this.getDb();
    const [dayEvaluations, interviews, prepDays, smach, documents] = await Promise.all([
      db<AgamDayEvaluation[]>`
        select ev.* from agam_day_evaluations ev
        join agam_candidates cand on cand.id = ev.candidate_id
        where cand.cycle_id = ${cycleId} and cand.archived = false
      `,
      db<AgamInterview[]>`
        select iv.* from agam_interviews iv
        join agam_candidates cand on cand.id = iv.candidate_id
        where cand.cycle_id = ${cycleId} and cand.archived = false
      `,
      db<AgamPrepDayEvaluation[]>`
        select pd.* from agam_preparation_day_evaluations pd
        join agam_candidates cand on cand.id = pd.candidate_id
        where cand.cycle_id = ${cycleId} and cand.archived = false
      `,
      db<AgamSmachEvaluation[]>`
        select sm.* from agam_smach_evaluations sm
        join agam_candidates cand on cand.id = sm.candidate_id
        where cand.cycle_id = ${cycleId} and cand.archived = false
      `,
      db<Omit<AgamDocument, "file_url">[]>`
        select doc.id, doc.candidate_id, doc.name, doc.document_type, doc.upload_source, doc.notes,
          doc.uploaded_by_name, doc.file_size, doc.content_type, doc.approved_at, doc.approved_by_name,
          doc.created_at, doc.updated_at
        from agam_candidate_documents doc
        join agam_candidates cand on cand.id = doc.candidate_id
        where cand.cycle_id = ${cycleId} and cand.archived = false
      `,
    ]);
    return { dayEvaluations, interviews, prepDays, smach, documents };
  }
}
