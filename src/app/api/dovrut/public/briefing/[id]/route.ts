import { z } from "zod";
import { DovrutConceptService } from "@/modules/dovrut/services/concept.service";
import { DovrutFileService } from "@/modules/dovrut/services/file.service";

const GONE_PAGE = `<!doctype html>
<html lang="he" dir="rtl">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>דף תדרוך</title></head>
<body style="font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:90vh;margin:0;padding:1rem;text-align:center">
<main><h1 style="font-size:1.4rem">הקישור לתדרוך כבר לא פעיל</h1><p>אפשר לבקש מהדוברות לשלוח אותו שוב.</p></main>
</body></html>`;

/** The PDF behind a briefing message. The interviewees have no user, so the link itself opens it. */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const service = new DovrutFileService();
  const file = z.string().uuid().safeParse(id).success ? await service.getBriefing(id) : null;
  const concept = file ? await new DovrutConceptService().getById(file.concept_id) : null;
  if (!file || !concept || concept.deleted_at) {
    return new Response(GONE_PAGE, {
      status: 404,
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
  const response = await service.respond(file, request);
  response.headers.set("X-Robots-Tag", "noindex");
  return response;
}
