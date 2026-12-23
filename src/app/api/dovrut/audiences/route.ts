import { NextResponse } from "next/server";
import { z } from "zod";
import { DovrutAccessService } from "@/modules/dovrut/services/access.service";
import { DovrutAudienceMessageService } from "@/modules/dovrut/services/audience-message.service";

const createSchema = z.object({
  kind: z.enum(["audience", "domain"]),
  label: z.string().trim().min(1).max(60),
  messages: z.array(z.object({ body: z.string().max(4000) })).max(50),
});

export async function GET() {
  const access = await new DovrutAccessService().requireDovrutAccess();
  if ("error" in access) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  const service = new DovrutAudienceMessageService();
  const [groups, messages] = await Promise.all([service.listGroups(), service.list()]);
  return NextResponse.json({ groups, messages });
}

export async function POST(request: Request) {
  const accessService = new DovrutAccessService();
  const access = await accessService.requireDovrutAccess();
  if ("error" in access) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  if (!accessService.canEditContent(access.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  }
  const service = new DovrutAudienceMessageService();
  const group = await service.createGroup(parsed.data.kind, parsed.data.label, access.profile.id);
  if (!group) return NextResponse.json({ error: "השם הזה כבר קיים ברשימה" }, { status: 409 });
  if (parsed.data.messages.some((message) => message.body.trim())) {
    await service.saveMessages(group, parsed.data.messages, [], access.profile.id);
  }
  return NextResponse.json({ group }, { status: 201 });
}
