import { NextResponse } from "next/server";
import { z } from "zod";
import { DovrutApprovalTokenService } from "@/modules/dovrut/services/approval-token.service";
import { DovrutConceptService } from "@/modules/dovrut/services/concept.service";
import { DovrutFileService } from "@/modules/dovrut/services/file.service";

/** The video behind an approval link: only for items of that link, and only while it is valid. */
export async function GET(
  request: Request,
  context: { params: Promise<{ token: string; id: string }> },
) {
  const { token, id } = await context.params;
  const service = new DovrutFileService();
  const [rows, file] = await Promise.all([
    new DovrutApprovalTokenService().listByLink(token),
    z.string().uuid().safeParse(id).success ? service.getById(id) : null,
  ]);
  const row = file ? rows.find((item) => item.concept_id === file.concept_id) : undefined;
  const concept = row ? await new DovrutConceptService().getById(row.concept_id) : null;
  if (
    !file ||
    !row ||
    row.used_at ||
    new Date(row.expires_at).getTime() <= Date.now() ||
    !concept ||
    concept.deleted_at ||
    concept.approval_status !== row.approval_step ||
    !concept.draft_videos?.includes(file.id)
  ) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return service.respond(file, request);
}
