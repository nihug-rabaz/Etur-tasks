import { NextResponse } from "next/server";
import { z } from "zod";
import { AgamAccessService } from "@/modules/agam/services/access.service";
import { AgamNotificationService } from "@/modules/agam/services/notification.service";
import { findRuleDefault, isValidTime } from "@/modules/agam/lib/notification-rules";

const patchSchema = z.object({
  enabled: z.boolean().optional(),
  anchor: z.enum(["registration", "selection_day", "prep_day", "smach_end", "bahad1_intake"]).optional(),
  offsetDays: z.number().int().min(-60).max(120).optional(),
  sendTime: z.string().refine(isValidTime, "שעה לא תקינה").optional(),
  audience: z.enum(["all", "needs_sakmar", "selected"]).optional(),
  title: z.string().trim().min(1).max(120).optional(),
  body: z.string().trim().min(1).max(600).optional(),
  linkUrl: z.string().trim().max(500).nullable().optional(),
});

export async function PUT(request: Request, context: { params: Promise<{ key: string }> }) {
  const access = await new AgamAccessService().requireAgamAccess("admin");
  if ("error" in access) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  const { key } = await context.params;
  if (!findRuleDefault(key)) return NextResponse.json({ error: "התראה לא קיימת" }, { status: 404 });
  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "נתונים לא תקינים" }, { status: 400 });
  }
  const { linkUrl: linkUrlRaw, ...rest } = parsed.data;
  const patch = {
    ...rest,
    ...(linkUrlRaw !== undefined ? { linkUrl: linkUrlRaw === "" ? null : linkUrlRaw } : {}),
  };
  if (patch.anchor === "registration" && (patch.offsetDays ?? 0) < 0) {
    return NextResponse.json({ error: "אי אפשר לשלוח לפני ההרשמה" }, { status: 400 });
  }
  const rule = await new AgamNotificationService().saveRule(key, patch);
  return NextResponse.json({ rule });
}

/** Restores the built-in defaults for this notification. */
export async function DELETE(_request: Request, context: { params: Promise<{ key: string }> }) {
  const access = await new AgamAccessService().requireAgamAccess("admin");
  if ("error" in access) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  const { key } = await context.params;
  if (!findRuleDefault(key)) return NextResponse.json({ error: "התראה לא קיימת" }, { status: 404 });
  await new AgamNotificationService().resetRule(key);
  return NextResponse.json({ ok: true });
}
