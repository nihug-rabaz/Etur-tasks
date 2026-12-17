import { BaseService } from "@/services/base.service";
import {
  DEFAULT_BAHAD1_CHECKLIST_CONFIG,
  parseBahad1ChecklistConfig,
  type Bahad1ChecklistConfigItem,
} from "@/modules/agam/lib/bahad1-checklist";

const KEY = "agam_bahad1_checklist";

/** The Bahad 1 checklist configuration, kept in app_settings (key/value) — no schema change. */
export class AgamChecklistService extends BaseService {
  public async getConfig(): Promise<Bahad1ChecklistConfigItem[]> {
    const db = this.getDb();
    const rows = await db<Array<{ value: string }>>`select value from app_settings where key = ${KEY} limit 1`;
    if (!rows[0]) return DEFAULT_BAHAD1_CHECKLIST_CONFIG;
    try {
      return parseBahad1ChecklistConfig(JSON.parse(rows[0].value));
    } catch {
      return DEFAULT_BAHAD1_CHECKLIST_CONFIG;
    }
  }

  public async saveConfig(items: Bahad1ChecklistConfigItem[]): Promise<Bahad1ChecklistConfigItem[]> {
    const clean = parseBahad1ChecklistConfig(items);
    const db = this.getDb();
    await db`
      insert into app_settings (key, value) values (${KEY}, ${JSON.stringify(clean)})
      on conflict (key) do update set value = excluded.value, updated_at = now()
    `;
    return clean;
  }
}

export class AgamCandidateChecklistService extends BaseService {
  /** Candidate ticks / unticks one item of his own checklist. */
  public async setItem(candidateId: string, itemId: string, done: boolean): Promise<Record<string, boolean>> {
    const db = this.getDb();
    const rows = await db<Array<{ pre_bahad1_checklist: Record<string, boolean> }>>`
      update agam_candidates
         set pre_bahad1_checklist = coalesce(pre_bahad1_checklist, '{}'::jsonb) || jsonb_build_object(${itemId}::text, ${done}::boolean),
             updated_at = now()
       where id = ${candidateId}::uuid
      returning pre_bahad1_checklist
    `;
    return rows[0]?.pre_bahad1_checklist ?? {};
  }
}
