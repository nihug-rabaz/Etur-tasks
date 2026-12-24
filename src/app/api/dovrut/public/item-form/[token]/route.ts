import { after, NextResponse } from "next/server";
import { z } from "zod";
import { DovrutConceptService } from "@/modules/dovrut/services/concept.service";
import { DovrutItemFormService } from "@/modules/dovrut/services/item-form.service";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => value || null);

const submitSchema = z.object({
  type: z.enum(["article_interview", "social_media"]),
  social_kind: z.enum(["text", "video"]).optional(),
  name: z.string().trim().min(1).max(200),
  details: z.string().trim().min(1).max(10_000),
  post_text: optionalText(10_000),
  media_outlet: optionalText(200),
  interviewer: optionalText(200),
  interviewees: z.array(z.string().trim().min(1).max(200)).max(20).optional(),
  wanted_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  submitter_name: z.string().trim().min(1).max(100),
  submitter_phone: optionalText(30),
});

/** An item from someone without a user. It enters as a draft: nothing is sent for approval yet. */
export async function POST(request: Request, context: { params: Promise<{ token: string }> }) {
  const forms = new DovrutItemFormService();
  const form = await forms.getByToken((await context.params).token);
  if (!form) return NextResponse.json({ error: "הקישור כבר לא פעיל" }, { status: 404 });
  const parsed = submitSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "חסרים פרטים או שהם ארוכים מדי" }, { status: 400 });
  }
  if (await forms.isOverLimit(form.id)) {
    return NextResponse.json(
      { error: "נשלחו הרבה אייטמים בשעה האחרונה. נסו שוב מאוחר יותר." },
      { status: 429 },
    );
  }
  const data = parsed.data;
  const social = data.type === "social_media";
  const service = new DovrutConceptService();
  const concept = await service.create(
    {
      name: data.name,
      project_id: null,
      type: data.type,
      details: data.details,
      notes: data.wanted_date
        ? `מועד רצוי: ${data.wanted_date.split("-").reverse().join(".")}`
        : null,
      content_type: social ? data.social_kind ?? "text" : null,
      draft_text: social && data.social_kind !== "video" ? data.post_text : null,
      media_outlet: data.media_outlet,
      interviewer: data.interviewer,
      interviewees: data.interviewees,
      is_draft: true,
      created_by: form.created_by,
      intake: {
        form_id: form.id,
        source: form.name,
        name: data.submitter_name,
        phone: data.submitter_phone,
      },
    },
    `${data.submitter_name} (${form.name})`,
  );
  after(() => service.notifyAdminsOfIntake(concept));
  return NextResponse.json({ ok: true }, { status: 201 });
}
