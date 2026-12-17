import { NextResponse } from "next/server";
import { z } from "zod";
import { AgamAccessService } from "@/modules/agam/services/access.service";
import { AgamCandidateMeService } from "@/modules/agam/services/candidate-me.service";
import { AgamCandidateChecklistService, AgamChecklistService } from "@/modules/agam/services/checklist.service";

const bodySchema = z.object({ itemId: z.string().trim().min(1).max(200), done: z.boolean() });

/** The candidate ticks an item of his own Bahad 1 checklist. */
export async function PATCH(request: Request) {
  const access = await new AgamAccessService().requireCandidateAccess();
  if ("error" in access) return NextResponse.json({ error: access.error }, { status: access.status });
  const candidate = await new AgamCandidateMeService().resolveForUser(access.profile.id, access.profile.email);
  if (!candidate) return NextResponse.json({ error: "לא נמצא תיק מועמד" }, { status: 404 });
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  const config = await new AgamChecklistService().getConfig();
  if (!config.some((item) => item.id === parsed.data.itemId)) {
    return NextResponse.json({ error: "פריט לא קיים" }, { status: 400 });
  }
  const checklist = await new AgamCandidateChecklistService().setItem(candidate.id, parsed.data.itemId, parsed.data.done);
  return NextResponse.json({ checklist });
}
