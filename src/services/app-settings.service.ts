import { BaseService } from "@/services/base.service";
import {
  DomainTabAppearanceMap,
  DomainTabIconName,
  defaultDomainTabAppearance,
  normalizeDomainTabIconName,
  parseDomainTabAppearance,
  serializeDomainTabAppearance,
} from "@/lib/ui/domain-tab-appearance";
import type { DomainKey } from "@/lib/ui/domains";

const MORNING_MESSAGE_TIME_KEY = "telegram_morning_message_time";
const DOMAIN_TAB_APPEARANCE_KEY = "domain_tab_appearance";
const ASSISTANT_RELEASED_KEY = "assistant_released";
const DEFAULT_MORNING_MESSAGE_TIME = "07:00";

export class AppSettingsService extends BaseService {
  public async getAssistantReleased(): Promise<boolean> {
    const db = this.getDb();
    const rows = await db<Array<{ value: string }>>`
      select value from app_settings where key = ${ASSISTANT_RELEASED_KEY} limit 1
    `.catch(() => []);
    return (rows[0]?.value ?? "").trim().toLowerCase() === "true";
  }

  /** One-shot release. Returns true if newly released, false if already released. */
  public async releaseAssistant(): Promise<{ released: boolean; already: boolean }> {
    const db = this.getDb();
    const updated = await db<Array<{ value: string }>>`
      insert into app_settings (key, value)
      values (${ASSISTANT_RELEASED_KEY}, ${"true"})
      on conflict (key) do update
      set value = excluded.value, updated_at = now()
      where app_settings.value is distinct from 'true'
      returning value
    `;
    if (updated.length > 0) {
      return { released: true, already: false };
    }
    return { released: true, already: true };
  }

  public async getMorningMessageTime(): Promise<string> {
    const db = this.getDb();
    const rows = await db<Array<{ value: string }>>`
      select value from app_settings where key = ${MORNING_MESSAGE_TIME_KEY} limit 1
    `.catch(() => []);
    const value = rows[0]?.value?.trim();
    return this.normalizeMorningMessageTime(value);
  }

  public async setMorningMessageTime(value: string): Promise<string> {
    const normalized = this.normalizeMorningMessageTime(value);
    const db = this.getDb();
    await db`
      insert into app_settings (key, value)
      values (${MORNING_MESSAGE_TIME_KEY}, ${normalized})
      on conflict (key) do update
      set value = excluded.value, updated_at = now()
    `;
    return normalized;
  }

  public normalizeMorningMessageTime(value?: string | null): string {
    const match = (value ?? "").trim().match(/^(\d{1,2}):(\d{2})$/);
    if (!match) return DEFAULT_MORNING_MESSAGE_TIME;
    const hour = Number.parseInt(match[1], 10);
    const minute = Number.parseInt(match[2], 10);
    if (hour < 0 || hour > 23 || minute < 0 || minute > 59) {
      return DEFAULT_MORNING_MESSAGE_TIME;
    }
    return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
  }

  public async getDomainTabAppearance(): Promise<DomainTabAppearanceMap> {
    const db = this.getDb();
    const rows = await db<Array<{ value: string }>>`
      select value from app_settings where key = ${DOMAIN_TAB_APPEARANCE_KEY} limit 1
    `.catch(() => []);
    return parseDomainTabAppearance(rows[0]?.value);
  }

  public async setDomainTabIcon(slug: DomainKey, icon: DomainTabIconName): Promise<DomainTabAppearanceMap> {
    const current = await this.getDomainTabAppearance();
    current[slug] = {
      ...current[slug],
      icon: normalizeDomainTabIconName(icon),
    };
    await this.saveDomainTabAppearance(current);
    return current;
  }

  public async setDomainTabImage(slug: DomainKey, imageUrl: string | null): Promise<DomainTabAppearanceMap> {
    const current = await this.getDomainTabAppearance();
    current[slug] = {
      ...current[slug],
      imageUrl: imageUrl?.trim() ? imageUrl.trim() : null,
    };
    await this.saveDomainTabAppearance(current);
    return current;
  }

  private async saveDomainTabAppearance(map: DomainTabAppearanceMap): Promise<void> {
    const db = this.getDb();
    const payload = serializeDomainTabAppearance(map);
    await db`
      insert into app_settings (key, value)
      values (${DOMAIN_TAB_APPEARANCE_KEY}, ${payload})
      on conflict (key) do update
      set value = excluded.value, updated_at = now()
    `;
  }
}

export function isMorningSummaryDue(
  hour: number,
  minute: number,
  configuredTime: string,
): boolean {
  const match = configuredTime.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return false;
  const start = Number.parseInt(match[1], 10) * 60 + Number.parseInt(match[2], 10);
  const now = hour * 60 + minute;
  // One-hour catch-up window (the cron ticks every 10 min). Without an upper bound the whole
  // morning job — rollover, digest queries, image rendering — re-ran every tick until midnight.
  return now >= start && now < start + MORNING_SUMMARY_WINDOW_MINUTES;
}

const MORNING_SUMMARY_WINDOW_MINUTES = 60;
