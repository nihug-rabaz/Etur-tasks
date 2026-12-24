import { NextResponse } from "next/server";
import { z } from "zod";
import { approverName as stepLabel } from "@/modules/dovrut/lib/approval-traffic-light";
import {
  DovrutApprovalTokenService,
  type DovrutApprovalToken,
} from "@/modules/dovrut/services/approval-token.service";
import { DovrutConceptService, DovrutConflictError } from "@/modules/dovrut/services/concept.service";
import { isVideoItem, socialKindLabel } from "@/modules/dovrut/lib/item-display";
import type { DovrutApprovalStatus, DovrutConcept } from "@/modules/dovrut/types";

const postSchema = z.object({
  decisions: z
    .array(
      z.object({
        conceptId: z.string().uuid(),
        action: z.enum(["approve", "reject"]),
        notes: z.string().max(2000).optional(),
      }),
    )
    .min(1)
    .max(100),
});

const PARALLEL_DECISIONS = 5;

type ItemState = "pending" | "approved" | "rejected" | "handled";

function isOpen(concept: DovrutConcept | null): concept is DovrutConcept {
  return Boolean(concept && !concept.deleted_at && !concept.archived_at);
}

function itemState(row: DovrutApprovalToken, concept: DovrutConcept): ItemState {
  if (row.used_at) return row.outcome ?? "handled";
  // The content was changed after it was sent: this link is about something that is gone.
  if (concept.type === "social_media" && !concept.approval_dispatch_sent_at) return "handled";
  // Approved or rejected elsewhere (in the app, or through another link).
  return concept.approval_status === row.approval_step ? "pending" : "handled";
}

async function loadLink(rawToken: string) {
  const rows = await new DovrutApprovalTokenService().listByLink(rawToken);
  if (rows.length === 0) return { error: "קישור לא נמצא", status: 404 as const };
  if (rows.every((row) => new Date(row.expires_at).getTime() <= Date.now())) {
    return { error: "הקישור פג תוקף — בקשו מהדוברות לשלוח שוב", status: 410 as const };
  }
  return { rows };
}

export async function GET(_request: Request, context: { params: Promise<{ token: string }> }) {
  const link = await loadLink((await context.params).token);
  if ("error" in link) return NextResponse.json({ error: link.error }, { status: link.status });

  const concepts = new Map(
    (await new DovrutConceptService().getByIds(link.rows.map((row) => row.concept_id))).map(
      (concept) => [concept.id, concept],
    ),
  );
  const items = [];
  for (const row of link.rows) {
    const concept = concepts.get(row.concept_id) ?? null;
    if (!isOpen(concept)) continue;
    const state = itemState(row, concept);
    // An answered link shows only the answer: the item may have changed since.
    if (state !== "pending") {
      items.push({
        id: concept.id,
        name: concept.name,
        details: null,
        interviewees: [],
        media_outlet: null,
        kind: null,
        post_text: null,
        video_ids: [],
        state,
      });
      continue;
    }
    items.push({
      id: concept.id,
      name: concept.name,
      details: concept.details,
      interviewees: concept.interviewees ?? [],
      media_outlet: concept.media_outlet,
      kind: socialKindLabel(concept),
      post_text: concept.type === "social_media" ? concept.draft_text : null,
      video_ids:
        concept.type === "social_media" && isVideoItem(concept) ? (concept.draft_videos ?? []) : [],
      state,
    });
  }
  if (items.length === 0) {
    return NextResponse.json({ error: "האייטם לא נמצא או בארכיון" }, { status: 404 });
  }
  return NextResponse.json({ approver: stepLabel(link.rows[0].approval_step), items });
}

export async function POST(request: Request, context: { params: Promise<{ token: string }> }) {
  const link = await loadLink((await context.params).token);
  if ("error" in link) return NextResponse.json({ error: link.error }, { status: link.status });
  const parsed = postSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Validation failed" }, { status: 400 });

  const tokens = new DovrutApprovalTokenService();
  const service = new DovrutConceptService();
  const fullyApproved: DovrutConcept[] = [];

  const decide = async (
    decision: (typeof parsed.data.decisions)[number],
  ): Promise<{ conceptId: string; ok: boolean; state?: ItemState; error?: string }> => {
    const row = link.rows.find((item) => item.concept_id === decision.conceptId);
    const concept = row ? await service.getById(row.concept_id) : null;
    if (!row || !isOpen(concept)) {
      return { conceptId: decision.conceptId, ok: false, error: "האייטם לא נמצא" };
    }
    const state = itemState(row, concept);
    if (state !== "pending") {
      return { conceptId: concept.id, ok: false, state, error: "האייטם כבר טופל" };
    }
    const outcome = decision.action === "approve" ? "approved" : "rejected";
    const claimed = await tokens.claimToken(row.token, outcome);
    if (!claimed) {
      return { conceptId: concept.id, ok: false, error: "הקישור נוצל או פג תוקף" };
    }
    try {
      const updated = await service.applyApproval({
        conceptId: concept.id,
        action: decision.action,
        approvalStep: row.approval_step as DovrutApprovalStatus,
        notes: decision.notes,
        actorName: `${stepLabel(row.approval_step)} (קישור אישור)`,
        actorEmail: null,
        skipNotify: true,
        expectedVersion: concept.updated_at,
      });
      if (outcome === "approved" && updated.approval_status === "approved") {
        fullyApproved.push(updated);
      }
      return { conceptId: concept.id, ok: true, state: outcome };
    } catch (error) {
      const conflict = error instanceof DovrutConflictError;
      if (!conflict) console.error("[dovrut-public-approval]", error);
      const now = conflict ? await service.getById(concept.id) : concept;
      // After a change of the content the link stays closed; the item has to be sent again.
      if (now && itemState({ ...row, used_at: null }, now) === "pending") {
        await tokens.releaseToken(row.token);
      }
      return {
        conceptId: concept.id,
        ok: false,
        error: conflict ? "האייטם השתנה בינתיים. רעננו את הדף ובדקו אותו שוב." : "הפעולה נכשלה",
      };
    }
  };

  // A few at a time: an approver can have dozens of items behind one link.
  const results = [];
  for (let start = 0; start < parsed.data.decisions.length; start += PARALLEL_DECISIONS) {
    const chunk = parsed.data.decisions.slice(start, start + PARALLEL_DECISIONS);
    results.push(...(await Promise.all(chunk.map(decide))));
  }
  await service.notifyAdminsOfFullApproval(fullyApproved);
  return NextResponse.json({ results });
}
