import { NextResponse } from "next/server";
import { z } from "zod";
import { isCycleScheduleKey } from "@/modules/agam/lib/cycle-schedule";
import { findProcessTaskDefault } from "@/modules/agam/lib/process-task-rules";
import { AgamAccessService } from "@/modules/agam/services/access.service";
import { AgamProcessTaskService } from "@/modules/agam/services/process-task.service";
import type { AgamCycleScheduleKey } from "@/modules/agam/types";

const patchSchema = z.object({
  enabled: z.boolean().optional(),
  anchor: z
    .string()
    .refine(isCycleScheduleKey, "שלב לא תקין")
    .transform((value) => value as AgamCycleScheduleKey)
    .optional(),
  offsetDays: z.number().int().min(-60).max(120).optional(),
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().trim().max(2000).optional(),
});

export async function PUT(request: Request, context: { params: Promise<{ key: string }> }) {
  const access = await new AgamAccessService().requireAgamAccess("admin");
  if ("error" in access) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  const { key } = await context.params;
  if (!findProcessTaskDefault(key)) return NextResponse.json({ error: "משימה לא קיימת" }, { status: 404 });
  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "נתונים לא תקינים" }, { status: 400 });
  }
  const rule = await new AgamProcessTaskService().saveRule(key, parsed.data);
  return NextResponse.json({ rule });
}

/** Restores the built-in defaults for this manager task. */
export async function DELETE(_request: Request, context: { params: Promise<{ key: string }> }) {
  const access = await new AgamAccessService().requireAgamAccess("admin");
  if ("error" in access) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  const { key } = await context.params;
  if (!findProcessTaskDefault(key)) return NextResponse.json({ error: "משימה לא קיימת" }, { status: 404 });
  await new AgamProcessTaskService().resetRule(key);
  return NextResponse.json({ ok: true });
}
