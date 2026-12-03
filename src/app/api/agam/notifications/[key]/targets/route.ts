import { NextResponse } from "next/server";
import { z } from "zod";
import { AgamAccessService } from "@/modules/agam/services/access.service";
import { AgamNotificationService } from "@/modules/agam/services/notification.service";
import { findRuleDefault } from "@/modules/agam/lib/notification-rules";

export async function GET(_request: Request, context: { params: Promise<{ key: string }> }) {
  const access = await new AgamAccessService().requireAgamAccess("admin");
  if ("error" in access) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  const { key } = await context.params;
  if (!findRuleDefault(key)) return NextResponse.json({ error: "התראה לא קיימת" }, { status: 404 });
  const candidateIds = await new AgamNotificationService().getTargets(key);
  return NextResponse.json({ candidateIds });
}

const bodySchema = z.object({ candidateIds: z.array(z.string().uuid()).max(2000) });

export async function PUT(request: Request, context: { params: Promise<{ key: string }> }) {
  const access = await new AgamAccessService().requireAgamAccess("admin");
  if ("error" in access) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  const { key } = await context.params;
  if (!findRuleDefault(key)) return NextResponse.json({ error: "התראה לא קיימת" }, { status: 404 });
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "נתונים לא תקינים" }, { status: 400 });
  await new AgamNotificationService().setTargets(key, parsed.data.candidateIds);
  return NextResponse.json({ ok: true, count: parsed.data.candidateIds.length });
}
