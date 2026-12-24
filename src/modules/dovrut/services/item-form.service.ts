import { randomBytes } from "node:crypto";
import { BaseService } from "@/services/base.service";
import { DovrutAudienceMessageService } from "@/modules/dovrut/services/audience-message.service";
import { DovrutProjectService } from "@/modules/dovrut/services/project.service";
import type { DovrutItemForm, DovrutItemFormOptions } from "@/modules/dovrut/types";

/** The link is open to whoever has it, so it cannot fill the system with items. */
const MAX_ITEMS_PER_HOUR = 20;

/** Links that let someone without a user send in an item. A link stays valid until it is cancelled. */
export class DovrutItemFormService extends BaseService {
  public async list(): Promise<DovrutItemForm[]> {
    const db = this.getDb();
    return db<DovrutItemForm[]>`
      select f.id, f.token, f.name, f.created_by, f.created_at,
        (select count(*)::int from dovrut_concepts c where c.intake_form_id = f.id) as item_count
      from dovrut_item_forms f
      where f.revoked_at is null
      order by f.created_at
    `;
  }

  public async create(name: string, createdBy: string): Promise<void> {
    const db = this.getDb();
    await db`
      insert into dovrut_item_forms (token, name, created_by)
      values (${randomBytes(24).toString("base64url")}, ${name}, ${createdBy})
    `;
  }

  public async revoke(id: string): Promise<boolean> {
    const db = this.getDb();
    const rows = await db<{ id: string }[]>`
      update dovrut_item_forms set revoked_at = now()
      where id = ${id} and revoked_at is null
      returning id
    `;
    return rows.length > 0;
  }

  /** Null when the link does not exist or was cancelled. */
  public async getByToken(token: string): Promise<DovrutItemForm | null> {
    const db = this.getDb();
    const rows = await db<DovrutItemForm[]>`
      select id, token, name, created_by, created_at from dovrut_item_forms
      where token = ${token} and revoked_at is null
      limit 1
    `;
    return rows[0] ?? null;
  }

  /** Names only: the page is open to whoever has the link. */
  public async options(): Promise<DovrutItemFormOptions> {
    const [projects, groups] = await Promise.all([
      new DovrutProjectService().listActive(),
      new DovrutAudienceMessageService().listGroups(),
    ]);
    return {
      projects: projects.map((project) => ({ value: project.id, label: project.name })),
      audiences: groups
        .filter((group) => group.kind === "audience")
        .map((group) => ({ value: group.key, label: group.key })),
      domains: groups
        .filter((group) => group.kind === "domain")
        .map((group) => ({ value: group.key, label: group.label })),
    };
  }

  public async isOverLimit(id: string): Promise<boolean> {
    const db = this.getDb();
    const rows = await db<{ n: number }[]>`
      select count(*)::int as n from dovrut_concepts
      where intake_form_id = ${id} and created_at > now() - interval '1 hour'
    `;
    return rows[0].n >= MAX_ITEMS_PER_HOUR;
  }
}
