import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { VIDEO_TYPES } from "@/modules/dovrut/lib/video-types";
import { DovrutAccessService } from "@/modules/dovrut/services/access.service";
import { DovrutConceptService, DovrutRuleError } from "@/modules/dovrut/services/concept.service";
import { DovrutFileError, DovrutFileService } from "@/modules/dovrut/services/file.service";

type Context = { params: Promise<{ id: string }> };

const registerSchema = z.object({ url: z.string().url(), name: z.string().min(1) });

async function requireItem(context: Context) {
  const accessService = new DovrutAccessService();
  const access = await accessService.requireDovrutAccess();
  if ("error" in access) {
    return { response: NextResponse.json({ error: access.error }, { status: access.status }) };
  }
  if (!accessService.canEditContent(access.role)) {
    return { response: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }
  const { id } = await context.params;
  const concept = z.string().uuid().safeParse(id).success
    ? await new DovrutConceptService().getById(id)
    : null;
  if (!concept || concept.deleted_at || concept.archived_at || concept.type !== "social_media") {
    return { response: NextResponse.json({ error: "האייטם לא נמצא" }, { status: 404 }) };
  }
  return { profile: access.profile, concept };
}

/** How the browser should upload: straight to the blob store, or through the server. */
export async function GET(_request: Request, context: Context) {
  const item = await requireItem(context);
  if ("response" in item) return item.response;
  return NextResponse.json({
    direct: Boolean(DovrutFileService.blobToken()),
    maxBytes: DovrutFileService.maxBytes(),
    prefix: DovrutFileService.blobPrefix(item.concept.id),
  });
}

export async function POST(request: Request, context: Context) {
  const item = await requireItem(context);
  if ("response" in item) return item.response;
  const { concept, profile } = item;
  const files = new DovrutFileService();
  try {
    let fileId: string;
    if (request.headers.get("content-type")?.startsWith("multipart/form-data")) {
      const file = (await request.formData()).get("file");
      if (!(file instanceof File)) throw new DovrutFileError("לא נבחר קובץ");
      fileId = await files.saveToDatabase(concept.id, file, profile.id);
    } else {
      const body = await request.json().catch(() => null);
      if (body?.type === "blob.generate-client-token") {
        const token = await handleUpload({
          token: DovrutFileService.blobToken(),
          request,
          body: body as HandleUploadBody,
          onBeforeGenerateToken: async (pathname) => {
            if (!pathname.startsWith(DovrutFileService.blobPrefix(concept.id))) {
              throw new DovrutFileError("נתיב לא תקין");
            }
            return {
              allowedContentTypes: VIDEO_TYPES,
              maximumSizeInBytes: DovrutFileService.maxBytes(),
              addRandomSuffix: true,
            };
          },
        });
        return NextResponse.json(token);
      }
      const parsed = registerSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: "Validation failed" }, { status: 400 });
      }
      fileId = await files.registerBlob(concept.id, parsed.data.url, parsed.data.name, profile.id);
    }
    const updated = await new DovrutConceptService().update(
      concept.id,
      { draft_videos: [fileId] },
      profile.name,
      profile.email,
    );
    await files.removeOthers(concept.id, fileId);
    return NextResponse.json({ concept: updated });
  } catch (error) {
    if (error instanceof DovrutFileError || error instanceof DovrutRuleError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("[dovrut-video]", error);
    return NextResponse.json({ error: "העלאת הסרטון נכשלה" }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: Context) {
  const item = await requireItem(context);
  if ("response" in item) return item.response;
  const updated = await new DovrutConceptService().update(
    item.concept.id,
    { draft_videos: [] },
    item.profile.name,
    item.profile.email,
  );
  await new DovrutFileService().removeOthers(item.concept.id, null);
  return NextResponse.json({ concept: updated });
}
