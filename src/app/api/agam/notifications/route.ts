import { NextResponse } from "next/server";
import { AgamAccessService } from "@/modules/agam/services/access.service";
import { AgamNotificationService } from "@/modules/agam/services/notification.service";

export async function GET() {
  const access = await new AgamAccessService().requireAgamAccess("admin");
  if ("error" in access) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  const rules = await new AgamNotificationService().listConfigs();
  return NextResponse.json({ rules });
}
