import { NextResponse } from "next/server";
import { AgamAccessService } from "@/modules/agam/services/access.service";
import { AgamProcessTaskService } from "@/modules/agam/services/process-task.service";

export async function GET() {
  const access = await new AgamAccessService().requireAgamAccess("admin");
  if ("error" in access) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  const rules = await new AgamProcessTaskService().listConfigs();
  return NextResponse.json({ rules });
}
