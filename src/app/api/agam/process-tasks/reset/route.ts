import { NextResponse } from "next/server";
import { z } from "zod";
import { AgamAccessService } from "@/modules/agam/services/access.service";
import { AgamProcessTaskService } from "@/modules/agam/services/process-task.service";

/** Hard cap so a stuck DB or external call can't hold the function until the 300s platform limit. */
export const maxDuration = 60;

const bodySchema = z.object({ cycleId: z.string().uuid() });

/** Deletes a cycle's open manager tasks and recreates them from the current rules. */
export async function POST(request: Request) {
  const access = await new AgamAccessService().requireAgamAccess("admin");
  if ("error" in access) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "נתונים לא תקינים" }, { status: 400 });
  }
  const result = await new AgamProcessTaskService().resetCycle(parsed.data.cycleId, access.profile.id);
  if (!result) return NextResponse.json({ error: "המחזור לא נמצא" }, { status: 404 });
  return NextResponse.json(result);
}
