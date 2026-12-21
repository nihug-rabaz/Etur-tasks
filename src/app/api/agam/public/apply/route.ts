import type { Session } from "next-auth";
import { getServerSession } from "next-auth/next";
import { NextResponse, after } from "next/server";
import { AgamActivityNotifyService } from "@/modules/agam/services/activity-notify.service";
import { z } from "zod";
import { authOptions } from "@/lib/auth-options";
import { AgamCandidateLinkService } from "@/modules/agam/services/candidate-link.service";
import { AgamCandidateService } from "@/modules/agam/services/candidate.service";
import { AgamCycleService } from "@/modules/agam/services/cycle.service";
import { normalizeEmail } from "@/modules/agam/lib/email";
import { checkRateLimit, clientIp } from "@/modules/agam/lib/rate-limit";
import { normalizePhone } from "@/modules/agam/lib/phone";

const applySchema = z.object({
  fullName: z.string().min(2),
  personalNumber: z.string().min(2),
  phone: z.string().optional().nullable(),
  questionnaireData: z.record(z.string(), z.unknown()).optional().nullable(),
  inviteSlug: z.string().min(4).max(64).optional().nullable(),
});

export async function POST(request: Request) {
  const ip = clientIp(request);
  if (!checkRateLimit(`agam-apply:${ip}`, 20, 60_000)) {
    return NextResponse.json({ error: "יותר מדי בקשות" }, { status: 429 });
  }
  try {
    const parsed = applySchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "נתונים לא תקינים" }, { status: 400 });
    }

    let cycleId: string | null = null;
    let cycleName: string | null = null;
    if (parsed.data.inviteSlug) {
      const cycle = await new AgamCycleService().getByInviteSlug(parsed.data.inviteSlug);
      if (!cycle || cycle.archived) {
        return NextResponse.json({ error: "קישור ההרשמה אינו פעיל" }, { status: 404 });
      }
      cycleId = cycle.id;
      cycleName = cycle.name;
    }

    const service = new AgamCandidateService();
    const existing = await service.findByPersonalNumber(parsed.data.personalNumber);
    if (existing) {
      return NextResponse.json({ error: "מספר אישי כבר קיים במערכת" }, { status: 409 });
    }
    const questionnaire = { ...(parsed.data.questionnaireData ?? {}) };
    const email = normalizeEmail(questionnaire.civilian_email);
    if (!email) {
      return NextResponse.json({ error: "נא למלא מייל תקין" }, { status: 400 });
    }
    questionnaire.civilian_email = email;
    const emailTaken = await service.findByEmail(email);
    if (emailTaken) {
      return NextResponse.json({ error: "המייל כבר רשום במערכת" }, { status: 409 });
    }
    // הסדר / שילובים are not asked a release date; their return to של״ת ends active service.
    const releaseSource = questionnaire.release_date || questionnaire.shalat_return_date;
    const releaseDateRaw = typeof releaseSource === "string" ? releaseSource.trim() : "";
    const releaseDate = /^\d{4}-\d{2}-\d{2}$/.test(releaseDateRaw) ? releaseDateRaw : null;
    const candidate = await service.create({
      full_name: parsed.data.fullName,
      personal_number: parsed.data.personalNumber,
      phone: normalizePhone(parsed.data.phone),
      email,
      command: typeof questionnaire.command === "string" ? questionnaire.command : null,
      direct_commander_name:
        typeof questionnaire.direct_commander_name === "string" ? questionnaire.direct_commander_name : null,
      planning_index: null,
      dapar: null,
      release_date: releaseDate,
      tash:
        questionnaire.has_tash === "כן" && /^[1-7]$/.test(String(questionnaire.tash ?? ""))
          ? Number(questionnaire.tash)
          : null,
      needs_sakmar: null,
      mabdak_approval: null,
      medical_issue: null,
      internet_test: null,
      questionnaire_data: questionnaire,
      cycle_id: cycleId,
    });
    after(() => new AgamActivityNotifyService().notify(candidate, "מילא את השאלון המקדים"));
    try {
      await service.addTimeline({
        candidate_id: candidate.id,
        event_type: "questionnaire",
        title: cycleName ? `הוגש שאלון מקדים · ${cycleName}` : "הוגש שאלון מקדים",
        actor_name: candidate.full_name,
        stage_key: "day_selection",
      });
    } catch (timelineError) {
      console.error("[agam] apply timeline note failed", timelineError);
    }
    const session = (await getServerSession(authOptions as never)) as Session | null;
    if (session?.user?.id) {
      try {
        await new AgamCandidateLinkService().linkSignedInApplicant(candidate.id, session.user.id);
      } catch (linkError) {
        console.error("[agam] apply link to signed-in user failed", linkError);
      }
    }
    return NextResponse.json({ ok: true, id: candidate.id, cycleId });
  } catch (error) {
    console.error("[agam] apply failed", error);
    return NextResponse.json({ error: "שליחה נכשלה" }, { status: 500 });
  }
}
