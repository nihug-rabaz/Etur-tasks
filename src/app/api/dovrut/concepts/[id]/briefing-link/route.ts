import { NextResponse } from "next/server";
import { z } from "zod";
import { AppUrls } from "@/lib/urls/app-urls";
import { itemAudiences, itemDomains } from "@/modules/dovrut/lib/item-display";
import { messagesForItem } from "@/modules/dovrut/lib/item-messages";
import { DovrutAccessService } from "@/modules/dovrut/services/access.service";
import { DovrutAudienceMessageService } from "@/modules/dovrut/services/audience-message.service";
import { DovrutConceptService } from "@/modules/dovrut/services/concept.service";
import { DovrutFileService } from "@/modules/dovrut/services/file.service";

/** Keeps the briefing as it is now, and returns a link that opens it without signing in. */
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
  const sections = messagesForItem(
    await new DovrutAudienceMessageService().list(),
    itemAudiences(concept),
    itemDomains(concept),
  );
  if (sections.length === 0) {
    return NextResponse.json({ error: "אין עדיין מסרים לאייטם" }, { status: 400 });
  }
  const linkId = await new DovrutFileService().saveBriefing(
    concept.id,
    {
      name: concept.name,
      media_outlet: concept.media_outlet,
      interviewer: concept.interviewer,
      interviewees: concept.interviewees ?? [],
      // Only what the page shows: the link is open to whoever has it.
      sections: sections.map(({ kind, title, messages }) => ({
        kind,
        title,
        messages: messages.map((row) => ({ id: row.id, title: row.title, body: row.body })),
      })),
    },
    access.profile.id,
  );
  const origin = AppUrls.getOrigin() || new URL(request.url).origin;
  return NextResponse.json({ url: `${origin}/dovrut-briefing/${linkId}` });
}
