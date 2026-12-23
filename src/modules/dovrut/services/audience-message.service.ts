import { BaseService } from "@/services/base.service";
import type {
  DovrutAudienceMessage,
  DovrutMessageGroup,
  DovrutMessageGroupKind,
} from "@/modules/dovrut/types";

export class DovrutAudienceMessageService extends BaseService {
  public async list(): Promise<DovrutAudienceMessage[]> {
    const db = this.getDb();
    return db<DovrutAudienceMessage[]>`
      select * from dovrut_audience_messages order by created_at, id
    `;
  }

  public async listGroups(): Promise<DovrutMessageGroup[]> {
    const db = this.getDb();
    return db<DovrutMessageGroup[]>`
      select id, kind, key, label from dovrut_message_groups
      where deleted_at is null
      order by position, label
    `;
  }

  /** Returns null when a group with this name already exists. */
  public async createGroup(
    kind: DovrutMessageGroupKind,
    label: string,
    createdBy: string,
  ): Promise<DovrutMessageGroup | null> {
    const existing = (await this.listGroups()).some(
      (group) => group.kind === kind && (group.label === label || group.key === label),
    );
    if (existing) return null;
    const db = this.getDb();
    // A group that was deleted and added again comes back with its key and its old messages.
    const revived = await db<DovrutMessageGroup[]>`
      update dovrut_message_groups set deleted_at = null
      where id = (
        select id from dovrut_message_groups
        where kind = ${kind} and deleted_at is not null and (label = ${label} or key = ${label})
        limit 1
      )
      returning id, kind, key, label
    `;
    if (revived[0]) return revived[0];
    const rows = await db<DovrutMessageGroup[]>`
      insert into dovrut_message_groups (kind, key, label, created_by)
      values (${kind}, ${label}, ${label}, ${createdBy})
      on conflict (kind, key) do nothing
      returning id, kind, key, label
    `;
    return rows[0] ?? null;
  }

  public async getGroup(id: string): Promise<DovrutMessageGroup | null> {
    return (await this.listGroups()).find((group) => group.id === id) ?? null;
  }

  /**
   * Updates and adds the given messages, and removes those of `knownIds` that were left out.
   * A message someone else added meanwhile is not in `knownIds`, so it stays.
   */
  public async saveMessages(
    group: DovrutMessageGroup,
    messages: Array<{ id?: string; body: string }>,
    knownIds: string[],
    createdBy: string,
  ): Promise<void> {
    const db = this.getDb();
    const own = (await this.list()).filter((row) =>
      group.kind === "audience"
        ? row.audience === group.key
        : row.audience === null && row.domain === group.key,
    );
    const ownIds = new Set(own.map((row) => row.id));
    const kept = new Set<string>();
    for (const message of messages) {
      const body = message.body.trim();
      if (!body) continue;
      if (message.id && ownIds.has(message.id)) {
        kept.add(message.id);
        await db`
          update dovrut_audience_messages set title = '', body = ${body}, updated_at = now()
          where id = ${message.id}
        `;
      } else {
        await db`
          insert into dovrut_audience_messages (audience, domain, title, body, created_by)
          values (
            ${group.kind === "audience" ? group.key : null},
            ${group.kind === "domain" ? group.key : null},
            '',
            ${body},
            ${createdBy}
          )
        `;
      }
    }
    for (const row of own) {
      if (knownIds.includes(row.id) && !kept.has(row.id)) await db`delete from dovrut_audience_messages where id = ${row.id}`;
    }
  }

  /** Hides the group from the lists; items that already use it keep it. */
  public async deleteGroup(id: string): Promise<boolean> {
    const db = this.getDb();
    const rows = await db<{ id: string }[]>`
      update dovrut_message_groups set deleted_at = now()
      where id = ${id} and deleted_at is null
      returning id
    `;
    return rows.length > 0;
  }
}
