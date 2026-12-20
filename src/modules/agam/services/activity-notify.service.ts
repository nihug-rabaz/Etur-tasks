import { BaseService } from "@/services/base.service";
import { NotificationService } from "@/services/notification.service";

const KEY = "agam_candidate_activity_recipients";

/**
 * Who gets a push when a candidate acts (uploads a document, submits the questionnaire or an exam,
 * ticks the checklist). Chosen in the officers admin "הגדרות" tab; kept in app_settings.
 */
export class AgamActivityNotifyService extends BaseService {
  public async getRecipientIds(): Promise<string[]> {
    const db = this.getDb();
    const rows = await db<Array<{ value: string }>>`select value from app_settings where key = ${KEY} limit 1`;
    try {
      const parsed = JSON.parse(rows[0]?.value ?? "[]") as unknown;
      return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : [];
    } catch {
      return [];
    }
  }

  public async saveRecipientIds(ids: string[]): Promise<string[]> {
    const clean = [...new Set(ids.filter((id) => /^[0-9a-f-]{36}$/i.test(id)))];
    const db = this.getDb();
    await db`
      insert into app_settings (key, value) values (${KEY}, ${JSON.stringify(clean)})
      on conflict (key) do update set value = excluded.value, updated_at = now()
    `;
    return clean;
  }

  /** Best effort: never throws (call it from after()). */
  public async notify(candidate: { id: string; full_name: string }, action: string): Promise<void> {
    try {
      const recipientIds = await this.getRecipientIds();
      if (recipientIds.length === 0) return;
      await new NotificationService().notifyAgamCandidateActivity({
        recipientIds,
        candidateId: candidate.id,
        fullName: candidate.full_name,
        action,
      });
    } catch (error) {
      console.error("[agam] candidate activity push failed:", error);
    }
  }
}
