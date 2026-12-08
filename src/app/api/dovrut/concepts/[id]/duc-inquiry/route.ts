import { NextResponse } from "next/server";
import { buildWaMeUrl } from "@/modules/dovrut/lib/wa-me";
import { buildInquiryParagraph } from "@/modules/dovrut/lib/inquiry-subjects";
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
  const paragraphs = names.map((name) => {
    const subject =
      subjects.find((row) => row.name.trim() === name) ??
      subjects.find((row) => row.name.trim().toLowerCase() === name.toLowerCase()) ??
      null;
    return {
      name,
      paragraph: subject ? buildInquiryParagraph(subject) : null,
    };
  });

  const lines = [
    `*תחקורים לדוצ* — ${concept.name}`,
    concept.project_name ? `פרויקט: ${concept.project_name}` : null,
    concept.media_outlet ? `מערכת: ${concept.media_outlet}` : null,
    "",
  ].filter((line): line is string => line !== null);

  if (paragraphs.length === 0) {
    lines.push("אין מרואיינים באייטם זה.");
  } else {
    for (const row of paragraphs) {
      lines.push(`*${row.name}*`);
      lines.push(row.paragraph?.trim() || "(אין כרטיס גורם תחקור תואם)");
      lines.push("");
    }
  }

  const message = lines.join("\n").trim();
  const settings = await new DovrutWorkflowSettingsService().get();
  const phone = settings.phones.idf_spokesperson?.trim() ?? "";
  const waMeUrl = phone ? buildWaMeUrl(phone, message) : null;

  return NextResponse.json({
    waMeUrl,
    text: message,
    phoneConfigured: Boolean(phone),
  });
}
