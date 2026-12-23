import { NextResponse } from "next/server";
import { buildWaMeUrl } from "@/modules/dovrut/lib/wa-me";
import { buildDucMessage } from "@/modules/dovrut/lib/duc-message";
import { DovrutAccessService } from "@/modules/dovrut/services/access.service";
import { DovrutConceptService } from "@/modules/dovrut/services/concept.service";
import { DovrutInquirySubjectService } from "@/modules/dovrut/services/inquiry-subject.service";
import { DovrutWorkflowSettingsService } from "@/modules/dovrut/services/workflow-settings.service";

/** דוצ / דוצה = דובר/ת צה״ל — שליחת תחקורי מרואיינים בוואטסאפ (לא PDF). */
export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const accessService = new DovrutAccessService();
  const access = await accessService.requireDovrutAccess();
  if ("error" in access) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  if (!accessService.canEditContent(access.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  const concept = await new DovrutConceptService().getById(id);
  if (!concept || concept.deleted_at) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const names = (concept.interviewees ?? []).map((name) => name.trim()).filter(Boolean);
  const subjects = await new DovrutInquirySubjectService().list();
  const message = buildDucMessage(
    [
      `*תחקורים לדו״צ* — ${concept.name}`,
      ...(concept.project_name ? [`פרויקט: ${concept.project_name}`] : []),
      ...(concept.media_outlet ? [`מערכת: ${concept.media_outlet}`] : []),
    ],
    names.map((name) => ({
      name,
      subject:
        subjects.find((row) => row.name.trim() === name) ??
        subjects.find((row) => row.name.trim().toLowerCase() === name.toLowerCase()) ??
        null,
    })),
  );
  const settings = await new DovrutWorkflowSettingsService().get();
  const phone = settings.phones.idf_spokesperson?.trim() ?? "";
  const waMeUrl = buildWaMeUrl(phone, message);

  return NextResponse.json({
    waMeUrl,
    text: message,
    phoneConfigured: Boolean(phone),
  });
}
