import { randomBytes } from "node:crypto";
import { BaseService } from "@/services/base.service";
import type { DovrutApprovalStatus } from "@/modules/dovrut/types";

export interface DovrutApprovalToken {
  id: string;
  token: string;
  concept_id: string;
  approval_step: string;
  expires_at: string;
  used_at: string | null;
  batch_token: string | null;
  outcome: "approved" | "rejected" | null;
  created_by: string | null;
  created_at: string;
}

const TOKEN_TTL_HOURS = 72;

export class DovrutApprovalTokenService extends BaseService {
  /** One link for all the items; each item has its own row, so it can be answered only once. */
  public async createBatch(
    conceptIds: string[],
    step: DovrutApprovalStatus | string,
    createdBy?: string | null,
  ): Promise<string> {
    const db = this.getDb();
    const batchToken = randomBytes(24).toString("base64url");
    const tokens = conceptIds.map(() => randomBytes(24).toString("base64url"));
    await db`
      insert into dovrut_approval_tokens (
        token, batch_token, concept_id, approval_step, expires_at, created_by, created_at
      )
      select
        row.token, ${batchToken}, row.concept_id, ${step},
        now() + (${TOKEN_TTL_HOURS}::int * interval '1 hour'),
        ${createdBy ?? null}::uuid,
        -- One insert has one now(); this keeps the items in the order they were sent.
        now() + row.position * interval '1 microsecond'
      from unnest(${tokens}::text[], ${conceptIds}::uuid[])
        with ordinality as row(token, concept_id, position)
    `;
    return batchToken;
  }

  /** All rows behind a link. Links sent before batches existed carry the row's own token. */
  public async listByLink(link: string): Promise<DovrutApprovalToken[]> {
    const db = this.getDb();
    return db<DovrutApprovalToken[]>`
      select * from dovrut_approval_tokens
      where batch_token = ${link} or token = ${link}
      order by created_at, id
    `;
  }

  /** Atomic claim: usable + unexpired only. Returns null if already used/expired/missing. */
  public async claimToken(
    token: string,
    outcome: "approved" | "rejected",
  ): Promise<DovrutApprovalToken | null> {
    const db = this.getDb();
    const rows = await db<DovrutApprovalToken[]>`
      update dovrut_approval_tokens
      set used_at = now(), outcome = ${outcome}
      where token = ${token}
        and used_at is null
        and expires_at > now()
      returning *
    `;
    return rows[0] ?? null;
  }

  /** The decision was not saved: the approver can try again. */
  public async releaseToken(token: string): Promise<void> {
    const db = this.getDb();
    await db`
      update dovrut_approval_tokens set used_at = null, outcome = null where token = ${token}
    `;
  }

  /** After a decision no other link may answer for the item; a new round needs a new link. */
  public async closeOpenTokens(conceptId: string): Promise<void> {
    const db = this.getDb();
    await db`
      update dovrut_approval_tokens set used_at = now()
      where concept_id = ${conceptId} and used_at is null
    `;
  }
}
