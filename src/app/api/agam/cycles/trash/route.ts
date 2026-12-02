import { NextResponse } from "next/server";
import { z } from "zod";
import { AgamAccessService } from "@/modules/agam/services/access.service";
import { AgamCycleService } from "@/modules/agam/services/cycle.service";

/** Cycle recycle bin — administrators only. */
export async function GET() {
  const accessService = new AgamAccessService();
  const access = await accessService.requireAgamAccess();
  if ("error" in access) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  if (!accessService.canAdmin(access.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const years = await new AgamCycleService().listTrashedYears();
  return NextResponse.json({ years });
}

const bodySchema = z.object({
  action: z.enum(["trash", "restore", "purge"]),
  year: z.number().int().min(2000).max(2100),
});

export async function POST(request: Request) {
  const accessService = new AgamAccessService();
  const access = await accessService.requireAgamAccess();
  if ("error" in access) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  if (!accessService.canAdmin(access.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "נתונים לא תקינים" }, { status: 400 });
  }
  const service = new AgamCycleService();
  const { action, year } = parsed.data;
  const count =
    action === "trash"
      ? await service.trashYear(year)
      : action === "restore"
        ? await service.restoreYear(year)
        : await service.purgeYear(year);
  if (count === 0) {
    return NextResponse.json({ error: "השנתון לא נמצא" }, { status: 404 });
  }
  return NextResponse.json({ ok: true, count });
}
