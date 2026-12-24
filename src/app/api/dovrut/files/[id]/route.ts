import { NextResponse } from "next/server";
import { z } from "zod";
import { DovrutAccessService } from "@/modules/dovrut/services/access.service";
import { DovrutFileService } from "@/modules/dovrut/services/file.service";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const access = await new DovrutAccessService().requireDovrutAccess();
  if ("error" in access) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  const { id } = await context.params;
  const service = new DovrutFileService();
  const file = z.string().uuid().safeParse(id).success ? await service.getById(id) : null;
  if (!file) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return service.respond(file, request);
}
