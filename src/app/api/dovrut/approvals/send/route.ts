import { NextResponse } from "next/server";
import { z } from "zod";
import { DovrutAccessService } from "@/modules/dovrut/services/access.service";
import {
  DovrutApprovalDispatchService,
  DovrutDispatchError,
} from "@/modules/dovrut/services/approval-dispatch.service";

const schema = z.object({ conceptIds: z.array(z.string().uuid()).min(1).max(100) });

/** One WhatsApp link for one or more items that wait for the same approver. */
export async function POST(request: Request) {
  const accessService = new DovrutAccessService();
  const access = await accessService.requireDovrutAccess();
  if ("error" in access) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  if (!accessService.canEditContent(access.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  }
  try {
    const result = await new DovrutApprovalDispatchService().dispatch(
      parsed.data.conceptIds,
      access.profile.id,
    );
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof DovrutDispatchError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    throw error;
  }
}
