import { NextResponse } from "next/server";
import { z } from "zod";
import { DovrutAccessService } from "@/modules/dovrut/services/access.service";
import { DovrutItemFormService } from "@/modules/dovrut/services/item-form.service";

/** Cancels the link. Items that already arrived through it stay. */
export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const accessService = new DovrutAccessService();
  const access = await accessService.requireDovrutAccess();
  if ("error" in access) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  if (!accessService.canEditContent(access.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await context.params;
  const revoked =
    z.string().uuid().safeParse(id).success && (await new DovrutItemFormService().revoke(id));
  if (!revoked) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
