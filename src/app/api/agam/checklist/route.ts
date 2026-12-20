import { NextResponse } from "next/server";
import { z } from "zod";
import { AgamAccessService } from "@/modules/agam/services/access.service";
import { AgamChecklistService } from "@/modules/agam/services/checklist.service";

/** Bahad 1 checklist configuration — read by staff, edited by agam admins (admin tab "צ׳ק ליסט"). */
export async function GET() {
  const access = await new AgamAccessService().requireAgamAccess();
  if ("error" in access) return NextResponse.json({ error: access.error }, { status: access.status });
  return NextResponse.json({ items: await new AgamChecklistService().getConfig() });
}

const bodySchema = z.object({
  items: z
    .array(
      z.object({
        id: z.string().trim().max(120).optional(),
        label: z.string().trim().min(1).max(200),
        opensAfter: z.string().trim().max(60).nullable().optional(),
        offsetDays: z.number().int().min(-30).max(0).optional(),
      }),
    )
    .max(60),
});

export async function PUT(request: Request) {
  const access = await new AgamAccessService().requireAgamAccess("admin");
  if ("error" in access) return NextResponse.json({ error: access.error }, { status: access.status });
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  const items = await new AgamChecklistService().saveConfig(
    parsed.data.items.map((item) => ({
      id: item.id || item.label,
      label: item.label,
      opensAfter: item.opensAfter ?? null,
      offsetDays: item.opensAfter ? (item.offsetDays ?? 0) : 0,
    })),
  );
  return NextResponse.json({ items });
}
