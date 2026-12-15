import { BaseService } from "@/services/base.service";
import { OneSignalService } from "@/services/onesignal.service";
import { AppUrls } from "@/lib/urls/app-urls";
import { documentMatchesType } from "@/modules/agam/lib/document-types";
import {
  DEFAULT_LINK,
  NOTIFICATION_RULE_DEFAULTS,
  addDaysToDateKey,
  baseRuleKey,
  dueWeeklyOccurrence,
  findRuleDefault,
  isDueNow,
  occurrenceLogKey,
  israelDateKey,
  israelLocalNow,
  personalize,
  type NotificationAnchor,
  type NotificationAudience,
  type NotificationRuleConfig,
  type NotificationRuleDef,
  type NotificationRuleSettings,
  type NotificationSkipWhen,
} from "@/modules/agam/lib/notification-rules";

type RuleRow = {
  key: string;
  enabled: boolean;
  anchor: NotificationAnchor;
  offset_days: number;
  send_time: string;
  audience: NotificationAudience;
  title: string;
  body: string;
  link_url: string | null;
};

type CandidateRow = {
  id: string;
  full_name: string;
  linked_user_id: string;
  needs_sakmar: boolean | null;
  created_at: Date | string;
  schedule: Record<string, string | null> | null;
};

const MAX_ATTEMPTS_PER_RUN = 250;
/** Parallel pushes per batch (each batch is one reservation insert + ≤10 OneSignal calls). */
const SEND_BATCH_SIZE = 10;

function toDef(base: NotificationRuleDef, row: RuleRow | undefined): NotificationRuleDef {
  if (!row) return { ...base };
  return {
    ...base,
    enabled: row.enabled,
    anchor: row.anchor,
    offsetDays: row.offset_days,
    sendTime: row.send_time,
    audience: row.audience,
    title: row.title,
    body: row.body,
    linkUrl: row.link_url,
  };
}

function absoluteUrl(link: string | null): string | undefined {
  const target = link?.trim() || DEFAULT_LINK;
  if (/^https?:\/\//i.test(target)) return target;
  const origin = AppUrls.getOrigin();
  return origin ? `${origin}${target.startsWith("/") ? "" : "/"}${target}` : target;
}

export class AgamNotificationService extends BaseService {
  private async loadRows(): Promise<Map<string, RuleRow>> {
    const db = this.getDb();
    const rows = await db<RuleRow[]>`select * from agam_notification_rules`;
    return new Map(rows.map((row) => [row.key, row]));
  }

  public async listConfigs(): Promise<NotificationRuleConfig[]> {
    const db = this.getDb();
    const [rows, sent, selected] = await Promise.all([
      this.loadRows(),
      db<{ rule_key: string; n: number }[]>`
        select rule_key, count(*)::int as n from agam_notification_log group by rule_key
      `,
      db<{ rule_key: string; n: number }[]>`
        select rule_key, count(*)::int as n from agam_notification_targets group by rule_key
      `,
    ]);
    const sentBy = new Map<string, number>();
    for (const row of sent) {
      const key = baseRuleKey(row.rule_key);
      sentBy.set(key, (sentBy.get(key) ?? 0) + row.n);
    }
    const selectedBy = new Map(selected.map((row) => [row.rule_key, row.n]));
    return NOTIFICATION_RULE_DEFAULTS.map((base) => ({
      ...toDef(base, rows.get(base.key)),
      sentCount: sentBy.get(base.key) ?? 0,
      selectedCount: selectedBy.get(base.key) ?? 0,
      customized: rows.has(base.key),
    }));
  }

  public async saveRule(key: string, patch: Partial<NotificationRuleSettings>): Promise<NotificationRuleDef | null> {
    const base = findRuleDefault(key);
    if (!base) return null;
    const rows = await this.loadRows();
    // postgres rejects undefined params — ignore unset patch fields so toggles don't wipe defaults.
    const cleanPatch = Object.fromEntries(
      Object.entries(patch).filter(([, value]) => value !== undefined),
    ) as Partial<NotificationRuleSettings>;
    const merged: NotificationRuleDef = { ...toDef(base, rows.get(key)), ...cleanPatch };
    const db = this.getDb();
    await db`
      insert into agam_notification_rules (key, enabled, anchor, offset_days, send_time, audience, title, body, link_url, updated_at)
      values (
        ${key}, ${merged.enabled}, ${merged.anchor}, ${merged.offsetDays}, ${merged.sendTime},
        ${merged.audience}, ${merged.title}, ${merged.body}, ${merged.linkUrl ?? null}, now()
      )
      on conflict (key) do update set
        enabled = excluded.enabled,
        anchor = excluded.anchor,
        offset_days = excluded.offset_days,
        send_time = excluded.send_time,
        audience = excluded.audience,
        title = excluded.title,
        body = excluded.body,
        link_url = excluded.link_url,
        updated_at = now()
    `;
    return merged;
  }

  public async resetRule(key: string): Promise<void> {
    const db = this.getDb();
    await db`delete from agam_notification_rules where key = ${key}`;
  }

  public async getTargets(key: string): Promise<string[]> {
    const db = this.getDb();
    const rows = await db<{ candidate_id: string }[]>`
      select candidate_id from agam_notification_targets where rule_key = ${key}
    `;
    return rows.map((row) => row.candidate_id);
  }

  public async setTargets(key: string, candidateIds: string[]): Promise<void> {
    const db = this.getDb();
    const ids = [...new Set(candidateIds)];
    await db`delete from agam_notification_targets where rule_key = ${key}`;
    if (ids.length > 0) {
      await db`
        insert into agam_notification_targets (rule_key, candidate_id)
        select ${key}, c.id from agam_candidates c where c.id = any(${ids}::uuid[])
        on conflict do nothing
      `;
    }
  }

  /** Sends the rule's message to one user (admin preview). */
  public async sendTest(key: string, userId: string, name: string): Promise<boolean> {
    const base = findRuleDefault(key);
    if (!base) return false;
    const rule = toDef(base, (await this.loadRows()).get(key));
    const text = `${rule.title}\n${personalize(rule.body, name)}`;
    return new OneSignalService().sendTextToUser(userId, text, absoluteUrl(rule.linkUrl));
  }

  /** Cron entry: sends every due, enabled rule to eligible candidates that have not received it yet. */
  public async runDue(now = new Date()): Promise<{ attempted: number; sent: number; rules: number }> {
    const push = new OneSignalService();
    if (!push.isReady()) return { attempted: 0, sent: 0, rules: 0 };

    const rows = await this.loadRows();
    const rules = NOTIFICATION_RULE_DEFAULTS.map((base) => toDef(base, rows.get(base.key))).filter(
      (rule) => rule.enabled,
    );
    if (rules.length === 0) return { attempted: 0, sent: 0, rules: 0 };

    const db = this.getDb();
    const candidates = await db<CandidateRow[]>`
      select cand.id, cand.full_name, cand.linked_user_id, cand.needs_sakmar, cand.created_at, c.schedule
      from agam_candidates cand
      left join agam_cycles c on c.id = cand.cycle_id
      where cand.archived = false
        and cand.linked_user_id is not null
        and cand.status <> 'not_passed'
        and (c.id is null or c.deleted_at is null)
    `;
    if (candidates.length === 0) return { attempted: 0, sent: 0, rules: rules.length };

    const ruleKeys = rules.map((rule) => rule.key);
    const [logRows, targetRows] = await Promise.all([
      db<{ rule_key: string; candidate_id: string }[]>`
        select rule_key, candidate_id from agam_notification_log
        where split_part(rule_key, '#', 1) = any(${ruleKeys})
      `,
      db<{ rule_key: string; candidate_id: string }[]>`
        select rule_key, candidate_id from agam_notification_targets where rule_key = any(${ruleKeys})
      `,
    ]);
    const logged = new Set(logRows.map((row) => `${row.rule_key}:${row.candidate_id}`));
    const targeted = new Set(targetRows.map((row) => `${row.rule_key}:${row.candidate_id}`));

    const skipKinds = new Set(rules.map((rule) => rule.skipWhen).filter(Boolean) as NotificationSkipWhen[]);
    const done = await this.loadCompletion(skipKinds);

    const nowLocal = israelLocalNow(now);
    const jobs: Array<{ logKey: string; ruleKey: string; candidateId: string; userId: string; text: string; url: string | undefined }> = [];

    collect: for (const rule of rules) {
      for (const candidate of candidates) {
        if (jobs.length >= MAX_ATTEMPTS_PER_RUN) break collect;
        if (rule.audience === "needs_sakmar" && candidate.needs_sakmar !== true) continue;
        if (rule.audience === "selected" && !targeted.has(`${rule.key}:${candidate.id}`)) continue;

        const anchorDate =
          rule.anchor === "registration"
            ? israelDateKey(new Date(candidate.created_at))
            : (candidate.schedule?.[rule.anchor] ?? null);
        if (!anchorDate || !/^\d{4}-\d{2}-\d{2}$/.test(anchorDate)) continue;

        let occurrence: string | null = null;
        if (rule.repeat) {
          const until = candidate.schedule?.[rule.repeat.until] ?? null;
          occurrence = dueWeeklyOccurrence(
            addDaysToDateKey(anchorDate, rule.offsetDays),
            until && /^\d{4}-\d{2}-\d{2}$/.test(until) ? until : null,
            rule.repeat,
            rule.sendTime,
            nowLocal,
          );
          if (!occurrence) continue;
        } else if (!isDueNow(anchorDate, rule, nowLocal)) {
          continue;
        }
        const logKey = occurrenceLogKey(rule.key, occurrence);
        if (logged.has(`${logKey}:${candidate.id}`)) continue;
        if (rule.skipWhen && done[rule.skipWhen].has(candidate.id)) continue;

        jobs.push({
          logKey,
          ruleKey: rule.key,
          candidateId: candidate.id,
          userId: candidate.linked_user_id,
          text: `${rule.title}\n${personalize(rule.body, candidate.full_name)}`,
          url: absoluteUrl(rule.linkUrl),
        });
      }
    }

    const attempted = jobs.length;
    let sent = 0;
    for (let i = 0; i < jobs.length; i += SEND_BATCH_SIZE) {
      const batch = jobs.slice(i, i + SEND_BATCH_SIZE);
      // Reserve log rows first (PK rule_key+candidate_id): an overlapping run that already
      // reserved the same occurrence gets nothing back and skips it — no double send.
      const reservedRows = await db<{ rule_key: string; candidate_id: string }[]>`
        insert into agam_notification_log (rule_key, candidate_id)
        select * from unnest(
          ${batch.map((job) => job.logKey)}::text[],
          ${batch.map((job) => job.candidateId)}::uuid[]
        )
        on conflict do nothing
        returning rule_key, candidate_id
      `;
      const reserved = new Set(reservedRows.map((row) => `${row.rule_key}:${row.candidate_id}`));
      const toSend = batch.filter((job) => reserved.has(`${job.logKey}:${job.candidateId}`));

      const failed: typeof toSend = [];
      await Promise.all(
        toSend.map(async (job) => {
          try {
            // false = no push subscription yet. Release the reservation so the candidate still
            // gets it once they turn notifications on (candidates often subscribe after signing up).
            const ok = await push.sendTextToUser(job.userId, job.text, job.url);
            if (ok) sent += 1;
            else failed.push(job);
          } catch (error) {
            console.error("[agam-notifications]", job.ruleKey, job.candidateId, error);
            failed.push(job);
          }
        }),
      );

      if (failed.length > 0) {
        // Release reservations of failed or not-subscribed sends so the next run retries them.
        try {
          await db`
            delete from agam_notification_log l
            using unnest(
              ${failed.map((job) => job.logKey)}::text[],
              ${failed.map((job) => job.candidateId)}::uuid[]
            ) as f(rule_key, candidate_id)
            where l.rule_key = f.rule_key and l.candidate_id = f.candidate_id
          `;
        } catch (error) {
          console.error("[agam-notifications] release failed reservations", error);
        }
      }
    }
    return { attempted, sent, rules: rules.length };
  }

  private async loadCompletion(kinds: Set<NotificationSkipWhen>): Promise<Record<NotificationSkipWhen, Set<string>>> {
    const result: Record<NotificationSkipWhen, Set<string>> = {
      doc_870: new Set(),
      doc_sakmar: new Set(),
      interview_part: new Set(),
    };
    const db = this.getDb();
    if (kinds.has("doc_870") || kinds.has("doc_sakmar")) {
      const docs = await db<{ candidate_id: string; document_type: string | null; name: string }[]>`
        select candidate_id, document_type, name from agam_candidate_documents
      `;
      for (const doc of docs) {
        if (documentMatchesType(doc, "חוו״ד 870")) result.doc_870.add(doc.candidate_id);
        if (documentMatchesType(doc, "סכמ״ר")) result.doc_sakmar.add(doc.candidate_id);
      }
    }
    if (kinds.has("interview_part")) {
      const rows = await db<{ candidate_id: string }[]>`
        select distinct candidate_id from agam_interviews where candidate_part_completed_at is not null
      `;
      for (const row of rows) result.interview_part.add(row.candidate_id);
    }
    return result;
  }
}
