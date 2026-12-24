import { NextResponse } from "next/server";
import { z } from "zod";
import { DovrutAccessService } from "@/modules/dovrut/services/access.service";
import { DovrutCampaignService } from "@/modules/dovrut/services/campaign.service";
import { DovrutProjectService } from "@/modules/dovrut/services/project.service";

const schema = z.object({ kind: z.enum(["project", "campaign"]), id: z.string().uuid() });

/** After an item or a project was closed: is anything still open under its project / campaign? */
export async function GET(request: Request) {
  const access = await new DovrutAccessService().requireDovrutAccess();
  if ("error" in access) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  const parsed = schema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  const { kind, id } = parsed.data;
  if (kind === "project") {
    const service = new DovrutProjectService();
    const [done, project] = await Promise.all([service.isDone(id), service.getById(id)]);
    return NextResponse.json({ done, name: project?.name ?? "", campaignId: project?.campaign_id ?? null });
  }
  const service = new DovrutCampaignService();
  const [done, campaign] = await Promise.all([service.isDone(id), service.getById(id)]);
  return NextResponse.json({ done, name: campaign?.name ?? "", campaignId: null });
}
