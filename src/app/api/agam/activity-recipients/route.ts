import { NextResponse } from "next/server";
import { z } from "zod";
import { AgamAccessService } from "@/modules/agam/services/access.service";
import { AgamActivityNotifyService } from "@/modules/agam/services/activity-notify.service";

/** Staff who get a push when a candidate acts — agam admins choose them in "הגדרות". */
export async function GET() {
  const access = await new AgamAccessService().requireAgamAccess("admin");
  if ("error" in access) return NextResponse.json({ error: access.error }, { status: access.status });
  return NextResponse.json({ ids: await new AgamActivityNotifyService().getRecipientIds() });
}

export async function PUT(request: Request) {
  const access = await new AgamAccessService().requireAgamAccess("admin");
  if ("error" in access) return NextResponse.json({ error: access.error }, { status: access.status });
  const parsed = z.object({ ids: z.array(z.string().uuid()).max(30) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  return NextResponse.json({ ids: await new AgamActivityNotifyService().saveRecipientIds(parsed.data.ids) });
}
