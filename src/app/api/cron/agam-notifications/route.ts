import { NextResponse } from "next/server";
import { Env } from "@/lib/env";
import { AgamNotificationService } from "@/modules/agam/services/notification.service";

export async function GET(request: Request) {
  const cronSecret = Env.get("CRON_SECRET");
  if (!cronSecret || request.headers.get("authorization") !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const result = await new AgamNotificationService().runDue();
  return NextResponse.json({ ok: true, ...result });
}
