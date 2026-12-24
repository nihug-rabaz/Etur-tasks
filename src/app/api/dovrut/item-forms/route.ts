import { NextResponse } from "next/server";
import { z } from "zod";
import { AppUrls } from "@/lib/urls/app-urls";
import { DovrutAccessService } from "@/modules/dovrut/services/access.service";
import { DovrutItemFormService } from "@/modules/dovrut/services/item-form.service";

const createSchema = z.object({ name: z.string().trim().min(1).max(60) });

/** Whoever has the link can send items in, so only those who may create items see it. */
async function requireEditor() {
  const accessService = new DovrutAccessService();
  const access = await accessService.requireDovrutAccess();
  if ("error" in access) {
    return { response: NextResponse.json({ error: access.error }, { status: access.status }) };
  }
  if (!accessService.canEditContent(access.role)) {
    return { response: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }
  return { profile: access.profile };
}

async function listForms(request: Request) {
  const origin = AppUrls.getOrigin() || new URL(request.url).origin;
  const forms = await new DovrutItemFormService().list();
  return NextResponse.json(
    {
      forms: forms.map((form) => ({
        id: form.id,
        name: form.name,
        item_count: form.item_count,
        url: `${origin}/dovrut-form/${form.token}`,
      })),
    },
    { headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}

export async function GET(request: Request) {
  const access = await requireEditor();
  if ("response" in access) return access.response;
  return listForms(request);
}

export async function POST(request: Request) {
  const access = await requireEditor();
  if ("response" in access) return access.response;
  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "צריך לכתוב למי הקישור" }, { status: 400 });
  }
  await new DovrutItemFormService().create(parsed.data.name, access.profile.id);
  return listForms(request);
}
