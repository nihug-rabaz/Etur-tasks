import { NextResponse } from "next/server";
import { z } from "zod";
import { AppUrls } from "@/lib/urls/app-urls";
import { DovrutAccessService } from "@/modules/dovrut/services/access.service";
import { DovrutConceptService } from "@/modules/dovrut/services/concept.service";
import { DovrutFileError, DovrutFileService } from "@/modules/dovrut/services/file.service";

/** Keeps the briefing PDF as it is now, and returns a link that opens it without signing in. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const accessService = new DovrutAccessService();
  const access = await accessService.requireDovrutAccess();
  if ("error" in access) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  if (!accessService.canEditContent(access.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await context.params;
  const concept = z.string().uuid().safeParse(id).success
    ? await new DovrutConceptService().getById(id)
    : null;
  if (!concept || concept.deleted_at || concept.type !== "article_interview") {
    return NextResponse.json({ error: "האייטם לא נמצא" }, { status: 404 });
  }
  const file = await request
    .formData()
    .then((form) => form.get("file"))
    .catch(() => null);
  try {
    if (!(file instanceof File)) throw new DovrutFileError("לא נבחר קובץ");
    const fileId = await new DovrutFileService().saveBriefing(concept.id, file, access.profile.id);
    const origin = AppUrls.getOrigin() || new URL(request.url).origin;
    return NextResponse.json({ url: `${origin}/api/dovrut/public/briefing/${fileId}` });
  } catch (error) {
    if (error instanceof DovrutFileError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("[dovrut-briefing-link]", error);
    return NextResponse.json({ error: "יצירת הקישור נכשלה" }, { status: 500 });
  }
}
