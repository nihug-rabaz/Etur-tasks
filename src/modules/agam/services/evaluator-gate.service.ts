import { BaseService } from "@/services/base.service";
import { entryBlockers, hasQuestionnaireAnswers } from "@/modules/agam/lib/evaluator-entries";
import type { EvaluatorEntryKind } from "@/modules/agam/services/evaluator-portal.service";

/**
 * Server side of "no evaluation before the info exists" (officers team, 2026-12-20) for evaluators:
 * questionnaire first; prep day after a selection-day evaluation; סמ״ח after a prep-day evaluation.
 * An evaluator may always edit an entry he already has.
 */
export class AgamEvaluatorGateService extends BaseService {
  public async missingFor(kind: EvaluatorEntryKind, candidateId: string, evaluatorId: string): Promise<string[]> {
    const db = this.getDb();
    const [candidate] = await db<Array<{ questionnaire_data: unknown }>>`
      select questionnaire_data from agam_candidates where id = ${candidateId}::uuid
    `;
    if (!candidate) return [];
    const [counts] = await db<Array<{ mine: number; evaluation: number; prep: number }>>`
      select
        (case ${kind}::text
          when 'interview' then (select count(*) from agam_interviews where candidate_id = ${candidateId}::uuid and evaluator_id = ${evaluatorId}::uuid)
          when 'evaluation' then (select count(*) from agam_day_evaluations where candidate_id = ${candidateId}::uuid and evaluator_id = ${evaluatorId}::uuid)
          when 'prep' then (select count(*) from agam_preparation_day_evaluations where candidate_id = ${candidateId}::uuid and evaluator_id = ${evaluatorId}::uuid)
          else (select count(*) from agam_smach_evaluations where candidate_id = ${candidateId}::uuid and evaluator_id = ${evaluatorId}::uuid)
        end)::int as mine,
        (select count(*) from agam_day_evaluations where candidate_id = ${candidateId}::uuid)::int as evaluation,
        (select count(*) from agam_preparation_day_evaluations where candidate_id = ${candidateId}::uuid)::int as prep
    `;
    if ((counts?.mine ?? 0) > 0) return [];
    const evaluationDone = (counts?.evaluation ?? 0) > 0;
    const prepDone = (counts?.prep ?? 0) > 0;
    return entryBlockers(kind, {
      hasQuestionnaire: hasQuestionnaireAnswers(candidate.questionnaire_data),
      entries: {
        interview: { done: false },
        evaluation: { done: evaluationDone },
        prep: { done: prepDone },
        smach: { done: false },
      },
    });
  }
}
