import { NextResponse } from "next/server";
import { z } from "zod";
import { AgamAccessService } from "@/modules/agam/services/access.service";
import { AgamEvaluatorGateService } from "@/modules/agam/services/evaluator-gate.service";
import { AgamCandidateService } from "@/modules/agam/services/candidate.service";
import { AgamSmachService } from "@/modules/agam/services/smach.service";
import { isLegacySmachScores, PROFESSIONAL_CRITERIA, smachWeightedScore } from "@/modules/agam/lib/stages";
import { ScoringEngine } from "@/modules/agam/lib/scoring";

const bodySchema = z.object({
  candidateId: z.string().uuid(),
  professionalScores: z.record(z.string(), z.number().min(0).max(100)),
  professionalFeedback: z.record(z.string(), z.string()),
  keyPoints: z.string(),
  decision: z.enum(["מומלץ", "מומלץ בהסתייגות", "לא מומלץ"]).nullable(),
  decisionReasoning: z.string(),
  passed: z.boolean().nullable().optional(),
});

export async function POST(request: Request) {
  const accessService = new AgamAccessService();
  const access = await accessService.requireAgamAccess();
  if ("error" in access) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  if (!accessService.canEvaluate(access.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  }
  if (!(await accessService.canAccessCandidate(access.role, parsed.data.candidateId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  // Evaluators fill only when the info exists (questionnaire, earlier stages) — officers team, 2026-12-20.
  if (accessService.canScreen(access.role)) {
    const missing = await new AgamEvaluatorGateService().missingFor("smach", parsed.data.candidateId, access.profile.id);
    if (missing.length > 0) {
      return NextResponse.json({ error: `עוד לא אפשר למלא — חסר: ${missing.join(", ")}` }, { status: 409 });
    }
  }
  await new AgamSmachService().upsertMine({
    candidate_id: parsed.data.candidateId,
    evaluator_id: access.profile.id,
    evaluator_name: access.profile.name,
    professional_scores: parsed.data.professionalScores,
    professional_feedback: parsed.data.professionalFeedback,
    // Old evaluations (1–5 criteria) keep their average; the summary table is weighted out of 100.
    weighted_score: isLegacySmachScores(parsed.data.professionalScores)
      ? ScoringEngine.calcAverageScore(
          parsed.data.professionalScores,
          PROFESSIONAL_CRITERIA.map((criterion) => criterion.key),
        )
      : smachWeightedScore(parsed.data.professionalScores),
    key_points: parsed.data.keyPoints,
    decision: parsed.data.decision,
    decision_reasoning: parsed.data.decisionReasoning,
    passed: parsed.data.passed,
  });
  await new AgamCandidateService().addTimeline({
    candidate_id: parsed.data.candidateId,
    event_type: "evaluation",
    title: "נשמרה הערכת סמ״ח",
    actor_name: access.profile.name,
    stage_key: "smach",
  });
  return NextResponse.json({ ok: true });
}
