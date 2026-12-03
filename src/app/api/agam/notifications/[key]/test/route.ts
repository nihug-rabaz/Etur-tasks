import { NextResponse } from "next/server";
import { AgamAccessService } from "@/modules/agam/services/access.service";
import { AgamNotificationService } from "@/modules/agam/services/notification.service";
import { findRuleDefault } from "@/modules/agam/lib/notification-rules";

/** Sends the notification to the signed-in admin only, so the wording can be checked. */
export async function POST(_request: Request, context: { params: Promise<{ key: string }> }) {
  const access = await new AgamAccessService().requireAgamAccess("admin");
  if ("error" in access) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  const { key } = await context.params;
  if (!findRuleDefault(key)) return NextResponse.json({ error: "התראה לא קיימת" }, { status: 404 });
  const sent = await new AgamNotificationService().sendTest(key, access.profile.id, access.profile.name ?? "");
  if (!sent) {
    return NextResponse.json(
      { error: "לא נשלח — ודאו שהתראות מופעלות במכשיר הזה (כפתור הפעמון בראש המסך)" },
      { status: 409 },
    );
  }
  return NextResponse.json({ ok: true });
}
