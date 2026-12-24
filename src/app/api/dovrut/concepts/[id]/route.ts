import { NextResponse } from "next/server";
import { z } from "zod";
import { DovrutAccessService } from "@/modules/dovrut/services/access.service";
import { DovrutConceptService, DovrutRuleError } from "@/modules/dovrut/services/concept.service";
import type { DovrutWorkStatus } from "@/modules/dovrut/types";

const workStatus = z.enum(["planning", "production", "waiting_approvals", "waiting_publish", "approved"]);

const updateSchema = z.object({
  name: z.string().min(1).optional(),
  domain: z.string().trim().min(1).nullable()
    .optional(),
  interviewees: z.array(z.string()).optional(),
  media_outlet: z.string().nullable().optional(),
  interviewer: z.string().nullable().optional(),
  needs_briefing: z.boolean().optional(),
  requires_chief_rabbi: z.boolean().optional(),
  requires_deputy_commander: z.boolean().optional(),
  requires_branch_head: z.boolean().optional(),
  target_audience: z.string().nullable().optional(),
  target_audiences: z.array(z.string()).optional(),
  domains: z.array(z.string().trim().min(1)).optional(),
  is_draft: z.boolean().optional(),
  restore: z.boolean().optional(),
  link: z.string().nullable().optional(),
  details: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  work_status_article: workStatus.nullable().optional(),
  work_status_social: workStatus.nullable().optional(),
  approval_status: z
    .enum([
      "waiting_spokesperson_officer",
      "waiting_branch_head",
      "waiting_deputy_commander",
      "waiting_chief_rabbi",
      "waiting_command_rabbi",
      "approved",
    ])
    .nullable()
    .optional(),
  linked_task_id: z.string().uuid().nullable().optional(),
  content_type: z.enum(["carousel", "video", "image", "reels", "text"]).nullable().optional(),
  draft_text: z.string().nullable().optional(),
  draft_images: z.array(z.string()).optional(),
  partners: z.array(z.string()).optional(),
  briefing_done_at: z.string().datetime().nullable().optional(),
  archived_at: z.string().datetime().nullable().optional(),
  last_approval_note: z.string().nullable().optional(),
  archive: z.boolean().optional(),
  mark_briefing_done: z.boolean().optional(),
  /** Publish and archive. The link is required for articles only. */
  publish: z
    .object({
      link: z.string().nullable().optional(),
      /** The reason for publishing an article before all the approvals. */
      withoutApprovalsNote: z.string().trim().max(1000).optional(),
    })
    .optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const access = await new DovrutAccessService().requireDovrutAccess();
  if ("error" in access) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "האייטם לא נמצא" }, { status: 404 });
  }
  const service = new DovrutConceptService();
  const [concept, activity] = await Promise.all([service.getById(id), service.listActivity(id)]);
  if (!concept) return NextResponse.json({ error: "Not found" }, { status: 404 });
  void service.touchOpened(id);
  return NextResponse.json({ concept, item: concept, activity });
}

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    return await updateItem(request, context);
  } catch (error) {
    if (error instanceof DovrutRuleError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    throw error;
  }
}

async function updateItem(request: Request, context: { params: Promise<{ id: string }> }) {
  const accessService = new DovrutAccessService();
  const access = await accessService.requireDovrutAccess();
  if ("error" in access) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  if (!accessService.canEditContent(access.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  }
  const service = new DovrutConceptService();
  if (parsed.data.restore) {
    const ok = await service.restore(id);
    if (!ok) return NextResponse.json({ error: "Not found" }, { status: 404 });
    const restored = await service.getById(id);
    return NextResponse.json({ concept: restored, item: restored });
  }
  if (parsed.data.archive) {
    const concept = await service.archive(id, access.profile.name, access.profile.email);
    if (!concept) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({ concept, item: concept });
  }
  if (parsed.data.mark_briefing_done !== undefined) {
    const current = await service.getById(id);
    if (current?.type === "social_media") {
      return NextResponse.json({ error: "באייטם סושיאל אין תדרוך" }, { status: 400 });
    }
    const concept = await service.setBriefingDone(
      id,
      parsed.data.mark_briefing_done,
      access.profile.name,
      access.profile.email,
    );
    if (!concept) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({ concept, item: concept });
  }
  if (parsed.data.publish) {
    try {
      const concept = await service.publishAndArchive(
        id,
        parsed.data.publish.link ?? null,
        access.profile.name,
        access.profile.email,
        parsed.data.publish.withoutApprovalsNote,
      );
      if (!concept) return NextResponse.json({ error: "Not found" }, { status: 404 });
      return NextResponse.json({ concept, item: concept });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Publish failed";
      return NextResponse.json({ error: message }, { status: 400 });
    }
  }
  if (
    parsed.data.approval_status &&
    !accessService.canForceApproval(access.role)
  ) {
    return NextResponse.json({ error: "Only admin can set approval status" }, { status: 403 });
  }
  const existing = await service.getById(id);
  const patch = { ...parsed.data };
  delete patch.restore;
  delete patch.archive;
  delete patch.mark_briefing_done;
  delete patch.publish;
  const patchKeys = (Object.keys(patch) as Array<keyof typeof patch>).filter(
    (key) => patch[key] !== undefined,
  );
  const workKey = patchKeys.find(
    (key) => key === "work_status_article" || key === "work_status_social",
  );
  const workOnly = Boolean(workKey) && patchKeys.length === 1;
  if (workOnly && workKey) {
    const concept = await service.updateWorkStatus(
      id,
      patch[workKey] as DovrutWorkStatus,
      access.profile.name,
      access.profile.email,
    );
    if (!concept) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({ concept, item: concept });
  }
  if (existing?.type === "social_media") {
    patch.link = null;
  }
  if (
    patch.approval_status === "approved" &&
    existing?.type === "social_media" &&
    existing.approval_status !== "approved"
  ) {
    patch.work_status_social = "waiting_publish";
  }
  // Admin force to fully approved → same outcome as רבצ״ר final: ביצוע + notify
  if (
    patch.approval_status === "approved" &&
    existing?.type === "article_interview" &&
    existing.approval_status !== "approved"
  ) {
    patch.work_status_article = existing.briefing_done_at ? "waiting_publish" : "production";
  }
  const concept = await service.update(
    id,
    patch,
    access.profile.name,
    access.profile.email,
  );
  if (!concept) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (
    patch.approval_status === "approved" &&
    existing?.approval_status !== "approved" &&
    concept.type === "article_interview"
  ) {
    await service.notifyAdminsOfFullApproval([concept]);
  }
  if (
    patch.work_status_article !== undefined ||
    patch.work_status_social !== undefined ||
    patch.archived_at !== undefined
  ) {
    const { syncLinkedTaskFromConcept } = await import(
      "@/modules/dovrut/lib/task-status-sync"
    );
    await syncLinkedTaskFromConcept(concept);
  }
  return NextResponse.json({ concept, item: concept });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const accessService = new DovrutAccessService();
  const access = await accessService.requireDovrutAccess();
  if ("error" in access) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  const { searchParams } = new URL(request.url);
  const purge = searchParams.get("purge") === "1";
  if (purge && !accessService.canDelete(access.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (!purge && !accessService.canEditContent(access.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await context.params;
  const ok = purge
    ? await new DovrutConceptService().purge(id)
    : await new DovrutConceptService().softDelete(
        id,
        access.profile.name,
        access.profile.email,
      );
  if (!ok) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
