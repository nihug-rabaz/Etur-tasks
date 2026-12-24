import { NextResponse } from "next/server";
import { z } from "zod";
import { parseDovrutListScope } from "@/modules/dovrut/lib/record-scope";
import { DovrutAccessService } from "@/modules/dovrut/services/access.service";
import { DovrutProjectService } from "@/modules/dovrut/services/project.service";

const noStore = { headers: { "Cache-Control": "no-store, max-age=0" } };

const createSchema = z.object({
  name: z.string().min(1),
  description: z.string().nullable().optional(),
  target_audiences: z.array(z.string()).optional(),
  domains: z.array(z.string().trim().min(1)).optional(),
  status: z.enum(["active", "completed", "on_hold", "draft"]).optional(),
  campaign_id: z.string().uuid().nullable().optional(),
});

export async function GET(request: Request) {
  const access = await new DovrutAccessService().requireDovrutAccess();
  if ("error" in access) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status") as
    | "active"
    | "completed"
    | "on_hold"
    | "draft"
    | null;
  const projects = await new DovrutProjectService().list({
    scope: parseDovrutListScope(searchParams),
    status: status ?? undefined,
    campaignId: searchParams.get("campaignId") ?? undefined,
  });
  return NextResponse.json({ projects }, noStore);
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

  const body = await request.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  }

  const project = await new DovrutProjectService().create({
    ...parsed.data,
    created_by: access.profile.id,
  });
  return NextResponse.json({ project }, { status: 201 });
}
