import { BaseService } from "@/services/base.service";
import type { DovrutCampaign, DovrutCampaignStatus } from "@/modules/dovrut/types";
import type { DovrutListScope } from "@/modules/dovrut/lib/record-scope";

const RESTORE_WINDOW_DAYS = 30;

export class DovrutCampaignService extends BaseService {
  public async list(scope: DovrutListScope = "working"): Promise<DovrutCampaign[]> {
    const db = this.getDb();
    return db<DovrutCampaign[]>`
      select * from dovrut_campaigns
      where
        ${scope} = 'deleted' and deleted_at is not null
          and deleted_at > now() - (${RESTORE_WINDOW_DAYS}::int * interval '1 day')
        or ${scope} = 'archived' and deleted_at is null and status = 'completed'
        or ${scope} = 'working' and deleted_at is null and status in ('active', 'on_hold', 'draft')
        or ${scope} = 'drafts' and deleted_at is null and status = 'draft'
      order by updated_at desc
    `;
  }

  public async getById(id: string): Promise<DovrutCampaign | null> {
    const db = this.getDb();
    const rows = await db<DovrutCampaign[]>`
      select * from dovrut_campaigns where id = ${id} limit 1
    `;
    return rows[0] ?? null;
  }

  public async create(input: {
    name: string;
    description?: string | null;
    status?: DovrutCampaignStatus;
    created_by: string;
  }): Promise<DovrutCampaign> {
    const db = this.getDb();
    const rows = await db<DovrutCampaign[]>`
      insert into dovrut_campaigns (name, description, status, created_by)
      values (
        ${input.name},
        ${input.description ?? null},
        ${input.status ?? "active"},
        ${input.created_by}
      )
      returning *
    `;
    return rows[0];
  }

  public async update(
    id: string,
    input: Partial<{ name: string; description: string | null; status: DovrutCampaignStatus }>,
  ): Promise<DovrutCampaign | null> {
    const existing = await this.getById(id);
    if (!existing || existing.deleted_at) return null;
    const db = this.getDb();
    const rows = await db<DovrutCampaign[]>`
      update dovrut_campaigns set
        name = ${input.name ?? existing.name},
        description = ${input.description !== undefined ? input.description : existing.description},
        status = ${input.status ?? existing.status},
        updated_at = now()
      where id = ${id} and deleted_at is null
      returning *
    `;
    return rows[0] ?? null;
  }

  /** Every project ended or was deleted, and the campaign is still open. */
  public async isDone(id: string): Promise<boolean> {
    const db = this.getDb();
    const rows = await db<{ done: boolean }[]>`
      select count(p.id) > 0
        and count(p.id) filter (where p.deleted_at is null and p.status <> 'completed') = 0 as done
      from dovrut_campaigns c
      left join dovrut_projects p on p.campaign_id = c.id
      where c.id = ${id} and c.deleted_at is null and c.status <> 'completed'
    `;
    return Boolean(rows[0]?.done);
  }

  /** Its projects keep their status: until it is restored they are shown without a campaign. */
  public async softDelete(id: string): Promise<boolean> {
    const db = this.getDb();
    const rows = await db<{ id: string }[]>`
      update dovrut_campaigns
      set deleted_at = now(), updated_at = now()
      where id = ${id} and deleted_at is null
      returning id
    `;
    return rows.length > 0;
  }

  public async restore(id: string): Promise<boolean> {
    const db = this.getDb();
    const rows = await db<{ id: string }[]>`
      update dovrut_campaigns
      set deleted_at = null,
          -- Deleting used to turn a campaign into a draft.
          status = case when status = 'draft' then 'active' else status end,
          updated_at = now()
      where id = ${id}
        and deleted_at is not null
        and deleted_at > now() - (${RESTORE_WINDOW_DAYS}::int * interval '1 day')
      returning id
    `;
    return rows.length > 0;
  }

  public async purge(id: string): Promise<boolean> {
    const db = this.getDb();
    await db`
      update dovrut_projects
      set campaign_id = null, updated_at = now()
      where campaign_id = ${id}
    `;
    const rows = await db<{ id: string }[]>`
      delete from dovrut_campaigns where id = ${id} returning id
    `;
    return rows.length > 0;
  }

  public async delete(id: string): Promise<boolean> {
    return this.softDelete(id);
  }

  public async purgeExpired(days = RESTORE_WINDOW_DAYS): Promise<number> {
    const db = this.getDb();
    const expired = await db<{ id: string }[]>`
      select id from dovrut_campaigns
      where deleted_at is not null
        and deleted_at <= now() - (${days}::int * interval '1 day')
    `;
    for (const row of expired) {
      await this.purge(row.id);
    }
    return expired.length;
  }
}
