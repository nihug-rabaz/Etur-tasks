import { NextResponse } from "next/server";
import { DovrutAccessService } from "@/modules/dovrut/services/access.service";
import { DovrutNewsWatchService } from "@/modules/dovrut/services/news-watch.service";

export async function GET() {
  const access = await new DovrutAccessService().requireDovrutAccess();
  if ("error" in access) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  if (access.role === "approver") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const articles = await new DovrutNewsWatchService().listRecent();
  return NextResponse.json({ articles }, { headers: { "Cache-Control": "no-store, max-age=0" } });
}
