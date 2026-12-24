import { NextResponse } from "next/server";
import { z } from "zod";
import { buildDucMessage } from "@/modules/dovrut/lib/duc-message";
import { buildWaMeUrl } from "@/modules/dovrut/lib/wa-me";
import { DovrutAccessService } from "@/modules/dovrut/services/access.service";
import { DovrutInquirySubjectService } from "@/modules/dovrut/services/inquiry-subject.service";
import { DovrutWorkflowSettingsService } from "@/modules/dovrut/services/workflow-settings.service";

const schema = z.object({ ids: z.array(z.string().uuid()).min(1).max(200) });

/** The selected inquiry subjects, as paragraphs, in one WhatsApp message to דו״צ. */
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
  const wanted = new Set(parsed.data.ids);
  const people = (await new DovrutInquirySubjectService().list())
    .filter((row) => wanted.has(row.id))
    .sort((a, b) => a.name.localeCompare(b.name, "he"))
    .map((subject) => ({ name: subject.name, subject }));
  if (people.length === 0) {
    return NextResponse.json({ error: "לא נמצאו גורמים" }, { status: 404 });
  }
  const text = buildDucMessage(["*תחקורי גורמים:*"], people);
  const { phones } = await new DovrutWorkflowSettingsService().get();
  const phone = phones.idf_spokesperson.trim();
  return NextResponse.json({
    waMeUrl: buildWaMeUrl(phone, text),
    text,
    phoneConfigured: Boolean(phone),
  });
}
