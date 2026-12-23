import { NextResponse } from "next/server";
import { z } from "zod";
import { DovrutAccessService } from "@/modules/dovrut/services/access.service";
import { DovrutAudienceMessageService } from "@/modules/dovrut/services/audience-message.service";

const updateSchema = z.object({
  messages: z
    .array(z.object({ id: z.string().uuid().optional(), body: z.string().max(4000) }))
    .max(50),
});

type Context = { params: Promise<{ id: string }> };

export async function PUT(request: Request, context: Context) {
  const accessService = new DovrutAccessService();
  const access = await accessService.requireDovrutAccess();
  if ("error" in access) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  if (!accessService.canEditContent(access.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  }
  const service = new DovrutAudienceMessageService();
  const group = await service.getGroup((await context.params).id);
  if (!group) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await service.saveMessages(group, parsed.data.messages, access.profile.id);
  return NextResponse.json({ ok: true });
}

export async function DELETE(_request: Request, context: Context) {
  const accessService = new DovrutAccessService();
  const access = await accessService.requireDovrutAccess();
  if ("error" in access) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  if (!accessService.canEditContent(access.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const ok = await new DovrutAudienceMessageService().deleteGroup((await context.params).id);
  if (!ok) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
