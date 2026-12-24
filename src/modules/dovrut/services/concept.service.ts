import { BaseService } from "@/services/base.service";
import { AppUrls } from "@/lib/urls/app-urls";
import {
  DEFAULT_APPROVAL_FLAGS,
  getInitialApprovalStatus,
  getNextApprovalStatus,
  buildApprovalFlow,
  type ApprovalRequirementFlags,
} from "@/modules/dovrut/lib/approval-flows";
import {
  approverName,
  getMissingApprovals,
  PUBLISHED_WITHOUT_APPROVAL,
} from "@/modules/dovrut/lib/approval-traffic-light";
import { isSocialContentMissing } from "@/modules/dovrut/lib/item-display";
import type { DovrutListScope } from "@/modules/dovrut/lib/record-scope";
import { DovrutApprovalTokenService } from "@/modules/dovrut/services/approval-token.service";
import { DovrutFileService } from "@/modules/dovrut/services/file.service";
import { DovrutProjectService } from "@/modules/dovrut/services/project.service";
import { ModuleRoleService } from "@/shared/services/module-role.service";
import { OneSignalService } from "@/services/onesignal.service";
import type {
  DovrutActivityLog,
  DovrutApprovalStatus,
  DovrutConcept,
  DovrutConceptType,
  DovrutDomain,
  DovrutWorkStatus,
} from "@/modules/dovrut/types";

function flagsFromConcept(concept: Pick<
  DovrutConcept,
  "requires_branch_head" | "requires_deputy_commander" | "requires_chief_rabbi"
>): ApprovalRequirementFlags {
  return {
    requires_branch_head: Boolean(concept.requires_branch_head),
    requires_deputy_commander: Boolean(concept.requires_deputy_commander),
    requires_chief_rabbi: Boolean(concept.requires_chief_rabbi),
  };
}

/** A rule of the process was broken; the message is shown to the user. */
export class DovrutRuleError extends Error {}

/** Someone else changed the item since it was read. */
export class DovrutConflictError extends DovrutRuleError {
  constructor() {
    super("האייטם השתנה בינתיים. בדקו אותו שוב במסך מעודכן.");
  }
}

const UPDATE_ATTEMPTS = 3;

function sameVersion(a: string | Date, b: string | Date): boolean {
  return new Date(a).getTime() === new Date(b).getTime();
}

/** Social items from before the IDF spokesperson step have no approval status: they still need one. */
function withApprovalStep<T extends DovrutConcept>(row: T): T {
  if (row.type !== "social_media" || row.approval_status) return row;
  if (row.work_status_social === "approved") return { ...row, approval_status: "approved" };
  // Not sent to anyone yet, whatever station it had reached before approvals were added.
  return {
    ...row,
    approval_status: getInitialApprovalStatus(row),
    work_status_social: "planning",
  };
}

export class DovrutConceptService extends BaseService {
  public async list(filters?: {
    projectId?: string;
    type?: DovrutConceptType;
    approvalStatus?: DovrutApprovalStatus;
    activeOnly?: boolean;
    scope?: DovrutListScope;
  }): Promise<DovrutConcept[]> {
    const db = this.getDb();
    const scope = filters?.scope ?? "working";
    const projectId = filters?.projectId || null;
    const type = filters?.type ?? null;
    const approvalStatus = filters?.approvalStatus ?? null;
    const rows = await db<DovrutConcept[]>`
      select c.*, p.name as project_name
      from dovrut_concepts c
      left join dovrut_projects p on p.id = c.project_id and p.deleted_at is null
      where (${projectId}::uuid is null or c.project_id = ${projectId})
        and (${type}::text is null or c.type = ${type})
        and (${approvalStatus}::text is null or c.approval_status = ${approvalStatus})
        and (
          ${scope} = 'deleted' and c.deleted_at is not null
          or ${scope} = 'drafts' and c.deleted_at is null and c.is_draft
            and c.archived_at is null
          or ${scope} = 'working' and c.deleted_at is null
            and c.archived_at is null
            and (not c.is_draft or ${projectId}::uuid is not null)
          or ${scope} = 'archived' and c.deleted_at is null
            -- Items published before publishing also archived them have no archived_at.
            and (
              c.archived_at is not null
              or coalesce(c.work_status_article, c.work_status_social) = 'approved'
            )
        )
        and (
          ${!(filters?.activeOnly ?? false)}::boolean
          or coalesce(c.work_status_article, c.work_status_social, 'planning') <> 'approved'
        )
      order by c.updated_at desc
    `;
    return rows.map(withApprovalStep);
  }

  public async getById(id: string): Promise<DovrutConcept | null> {
    const db = this.getDb();
    const rows = await db<DovrutConcept[]>`
      select c.*, p.name as project_name
      from dovrut_concepts c
      left join dovrut_projects p on p.id = c.project_id and p.deleted_at is null
      where c.id = ${id}
      limit 1
    `;
    return rows[0] ? withApprovalStep(rows[0]) : null;
  }

  /** In the order of the ids; missing items are left out. */
  public async getByIds(ids: string[]): Promise<DovrutConcept[]> {
    if (ids.length === 0) return [];
    const db = this.getDb();
    const rows = await db<DovrutConcept[]>`
      select c.*, p.name as project_name
      from dovrut_concepts c
      left join dovrut_projects p on p.id = c.project_id and p.deleted_at is null
      where c.id = any(${ids}::uuid[])
    `;
    const byId = new Map(rows.map((row) => [row.id, withApprovalStep(row)]));
    return ids.flatMap((id) => byId.get(id) ?? []);
  }

  public async create(
    input: {
      name: string;
      project_id: string | null;
      type: DovrutConceptType;
      domain?: DovrutDomain | null;
      interviewees?: string[];
      media_outlet?: string | null;
      interviewer?: string | null;
      needs_briefing?: boolean;
      requires_chief_rabbi?: boolean;
      requires_deputy_commander?: boolean;
      requires_branch_head?: boolean;
      target_audience?: string | null;
      target_audiences?: string[];
      domains?: DovrutDomain[];
      is_draft?: boolean;
      link?: string | null;
      details?: string | null;
      notes?: string | null;
      content_type?: string | null;
      draft_text?: string | null;
      draft_images?: string[];
      draft_videos?: string[];
      partners?: string[];
      created_by: string | null;
      intake?: { form_id: string; source: string; name: string; phone: string | null };
    },
    actorName: string,
    actorEmail?: string | null,
  ): Promise<DovrutConcept> {
    const db = this.getDb();
    const isArticle = input.type === "article_interview";
    const flags: ApprovalRequirementFlags = {
      requires_chief_rabbi: input.requires_chief_rabbi ?? DEFAULT_APPROVAL_FLAGS.requires_chief_rabbi,
      requires_deputy_commander:
        input.requires_deputy_commander ?? DEFAULT_APPROVAL_FLAGS.requires_deputy_commander,
      requires_branch_head: input.requires_branch_head ?? DEFAULT_APPROVAL_FLAGS.requires_branch_head,
    };
    const approvalStatus = getInitialApprovalStatus({ type: input.type, ...flags });
    const needsBriefing = input.needs_briefing ?? true;
    const audiences =
      input.target_audiences?.length
        ? input.target_audiences
        : input.target_audience
          ? [input.target_audience]
          : [];
    const domains =
      input.domains?.length
        ? input.domains
        : input.domain
          ? [input.domain]
          : [];
    const rows = await db<DovrutConcept[]>`
      insert into dovrut_concepts (
        name, project_id, type, domain, domains, interviewees, media_outlet, interviewer, needs_briefing,
        requires_chief_rabbi, requires_deputy_commander, requires_branch_head, target_audience, target_audiences,
        link, details, notes, work_status_article, content_type, draft_text,
        draft_images, draft_videos, partners, work_status_social, approval_status, is_draft, created_by,
        intake_form_id, intake_source, submitter_name, submitter_phone
      ) values (
        ${input.name},
        ${input.project_id},
        ${input.type},
        ${isArticle ? domains[0] ?? null : null},
        ${domains},
        ${isArticle ? input.interviewees ?? [] : []},
        ${isArticle ? input.media_outlet ?? null : null},
        ${isArticle ? input.interviewer ?? null : null},
        ${isArticle ? needsBriefing : false},
        ${isArticle ? flags.requires_chief_rabbi : false},
        ${isArticle ? flags.requires_deputy_commander : false},
        ${isArticle ? flags.requires_branch_head : false},
        ${audiences[0] ?? null},
        ${audiences},
        ${isArticle ? input.link ?? null : null},
        ${input.details ?? null},
        ${input.notes ?? null},
        ${isArticle ? "planning" : null},
        ${!isArticle ? input.content_type ?? "text" : null},
        ${!isArticle ? input.draft_text ?? null : null},
        ${!isArticle ? input.draft_images ?? [] : []},
        ${!isArticle ? input.draft_videos ?? [] : []},
        ${!isArticle ? input.partners ?? [] : []},
        ${!isArticle ? "planning" : null},
        ${approvalStatus},
        ${Boolean(input.is_draft)},
        ${input.created_by},
        ${input.intake?.form_id ?? null},
        ${input.intake?.source ?? null},
        ${input.intake?.name ?? null},
        ${input.intake?.phone ?? null}
      )
      returning *
    `;
    const created = rows[0];
    await this.writeLog({
      concept_id: created.id,
      project_id: created.project_id,
      action_type: "created",
      details: input.intake ? `הגיע מ${input.intake.source} דרך הטופס` : "יצירת אייטם",
      user_name: actorName,
      user_email: actorEmail ?? null,
    });
    if (created.project_id) {
      await new DovrutProjectService().touchUpdated(created.project_id);
    }
    return (await this.getById(created.id))!;
  }

  public async markApprovalDispatched(id: string): Promise<DovrutConcept | null> {
    const db = this.getDb();
    await db`
      update dovrut_concepts
      set approval_dispatch_sent_at = now(),
          -- A draft is missing from the work screens, so it cannot wait for an approval.
          is_draft = false,
          rejected_at_step = null,
          rejection_reason = null,
          work_status_article = case
            when type = 'article_interview'
              and coalesce(work_status_article, 'planning') = 'planning' then 'waiting_approvals'
            else work_status_article
          end,
          work_status_social = case
            when type = 'social_media' then 'waiting_approvals'
            else work_status_social
          end,
          approval_status = coalesce(
            approval_status,
            case when type = 'social_media' then 'waiting_spokesperson_officer' end
          ),
          updated_at = now()
      where id = ${id} and deleted_at is null
        -- Approved a moment ago through an earlier link: nothing is waiting any more.
        and approval_status is distinct from 'approved'
    `;
    return this.getById(id);
  }

  public async update(
    id: string,
    patch: Partial<DovrutConcept>,
    actorName: string,
    actorEmail?: string | null,
    /** The version the caller decided on. Without it, a change in between is merged. */
    expectedVersion?: string,
    options?: { publishWithoutApprovals?: boolean },
  ): Promise<DovrutConcept | null> {
    for (let attempt = 0; attempt < UPDATE_ATTEMPTS; attempt += 1) {
      const existing = await this.getById(id);
      if (!existing) return null;
      if (expectedVersion && !sameVersion(existing.updated_at, expectedVersion)) break;
      const updated = await this.tryUpdate(existing, patch, actorName, actorEmail, options);
      if (updated) return updated;
    }
    throw new DovrutConflictError();
  }

  /** Writes every column, so it returns null when the row is no longer the one that was read. */
  private async tryUpdate(
    existing: DovrutConcept,
    patch: Partial<DovrutConcept>,
    actorName: string,
    actorEmail?: string | null,
    options?: { publishWithoutApprovals?: boolean },
  ): Promise<DovrutConcept | null> {
    const id = existing.id;
    const version = new Date(existing.updated_at).toISOString();
    const recalculated = this.recalculateApproval(existing, patch);
    if (recalculated) patch = { ...patch, ...recalculated };
    const contentReset = this.resetSocialApproval(existing, patch);
    if (contentReset) patch = { ...patch, ...contentReset };
    this.requireSocialApproval(existing, patch);
    if (!options?.publishWithoutApprovals) this.requireArticleApprovals(existing, patch);
    // Before the new content is saved, so an open link cannot approve it.
    if (contentReset) await new DovrutApprovalTokenService().closeOpenTokens(id);
    const db = this.getDb();
    const nextLink =
      existing.type === "social_media"
        ? null
        : patch.link !== undefined
          ? patch.link
          : existing.link;
    const nextAudiences =
      patch.target_audiences ??
      (patch.target_audience !== undefined
        ? patch.target_audience
          ? [patch.target_audience]
          : []
        : existing.target_audiences ?? []);
    const nextDomains =
      patch.domains ??
      (patch.domain !== undefined
        ? patch.domain
          ? [patch.domain]
          : []
        : existing.domains ?? []);
    const rows = await db<DovrutConcept[]>`
      update dovrut_concepts set
        name = ${patch.name ?? existing.name},
        domain = ${nextDomains[0] ?? null},
        domains = ${nextDomains},
        interviewees = ${patch.interviewees ?? existing.interviewees},
        media_outlet = ${patch.media_outlet !== undefined ? patch.media_outlet : existing.media_outlet},
        interviewer = ${patch.interviewer !== undefined ? patch.interviewer : existing.interviewer},
        needs_briefing = ${patch.needs_briefing ?? existing.needs_briefing},
        requires_chief_rabbi = ${
          patch.requires_chief_rabbi ?? existing.requires_chief_rabbi
        },
        requires_deputy_commander = ${
          patch.requires_deputy_commander ?? existing.requires_deputy_commander
        },
        requires_branch_head = ${
          patch.requires_branch_head ?? existing.requires_branch_head
        },
        target_audience = ${nextAudiences[0] ?? null},
        target_audiences = ${nextAudiences},
        is_draft = ${patch.is_draft ?? existing.is_draft},
        link = ${nextLink},
        details = ${patch.details !== undefined ? patch.details : existing.details},
        notes = ${patch.notes !== undefined ? patch.notes : existing.notes},
        work_status_article = ${
          patch.work_status_article !== undefined
            ? patch.work_status_article
            : existing.work_status_article
        },
        content_type = ${patch.content_type !== undefined ? patch.content_type : existing.content_type},
        draft_text = ${patch.draft_text !== undefined ? patch.draft_text : existing.draft_text},
        draft_images = ${patch.draft_images ?? existing.draft_images},
        draft_videos = ${patch.draft_videos ?? existing.draft_videos},
        partners = ${patch.partners ?? existing.partners},
        work_status_social = ${
          patch.work_status_social !== undefined
            ? patch.work_status_social
            : existing.work_status_social
        },
        approval_status = ${
          patch.approval_status !== undefined ? patch.approval_status : existing.approval_status
        },
        rejection_reason = ${
          patch.rejection_reason !== undefined ? patch.rejection_reason : existing.rejection_reason
        },
        rejected_at_step = ${
          patch.rejected_at_step !== undefined ? patch.rejected_at_step : existing.rejected_at_step
        },
        last_rejection_date = ${
          patch.last_rejection_date !== undefined
            ? patch.last_rejection_date
            : existing.last_rejection_date
        },
        linked_task_id = ${
          patch.linked_task_id !== undefined ? patch.linked_task_id : existing.linked_task_id
        },
        briefing_done_at = ${
          patch.briefing_done_at !== undefined ? patch.briefing_done_at : existing.briefing_done_at ?? null
        },
        archived_at = ${
          patch.archived_at !== undefined ? patch.archived_at : existing.archived_at ?? null
        },
        last_approval_note = ${
          patch.last_approval_note !== undefined
            ? patch.last_approval_note
            : existing.last_approval_note ?? null
        },
        approval_dispatch_sent_at = ${
          patch.approval_dispatch_sent_at !== undefined
            ? patch.approval_dispatch_sent_at
            : patch.approval_status !== undefined &&
                patch.approval_status !== existing.approval_status
              ? null
              : existing.approval_dispatch_sent_at ?? null
        },
        updated_at = now()
      where id = ${id}
        -- The version went through a JS date, which drops the microseconds.
        and updated_at between ${version}::timestamptz - interval '2 milliseconds'
          and ${version}::timestamptz + interval '2 milliseconds'
      returning *
    `;
    if (!rows[0]) return null;
    if (
      patch.linked_task_id !== undefined &&
      patch.linked_task_id !== existing.linked_task_id
    ) {
      await this.syncTaskConceptLink(id, existing.linked_task_id, patch.linked_task_id);
    }
    await this.writeLog({
      concept_id: id,
      project_id: existing.project_id,
      action_type: "updated",
      details: "עדכון אייטם",
      user_name: actorName,
      user_email: actorEmail ?? null,
    });
    return this.withProjectName(rows[0], existing.project_name);
  }

  public async updateWorkStatus(
    id: string,
    status: DovrutWorkStatus,
    actorName: string,
    actorEmail?: string | null,
    options?: { source?: "concept" | "task" },
  ): Promise<DovrutConcept | null> {
    // Prefer setWorkStatus so waiting_approvals seeds approval_status + task sync.
    return this.setWorkStatus(id, status, actorName, actorEmail, options);
  }

  /** The spokesperson approves the exact post or video, so changing it asks for a new approval. */
  private resetSocialApproval(
    existing: DovrutConcept,
    patch: Partial<DovrutConcept>,
  ): Partial<DovrutConcept> | null {
    if (existing.type !== "social_media" || existing.work_status_social === "approved") return null;
    const changed =
      (patch.draft_text !== undefined &&
        (patch.draft_text ?? "").trim() !== (existing.draft_text ?? "").trim()) ||
      (patch.content_type !== undefined && patch.content_type !== existing.content_type) ||
      (patch.draft_videos !== undefined &&
        patch.draft_videos.join() !== (existing.draft_videos ?? []).join());
    if (!changed) return null;
    if (!existing.approval_dispatch_sent_at && existing.approval_status !== "approved") return null;
    return {
      approval_status: getInitialApprovalStatus(existing),
      approval_dispatch_sent_at: null,
      last_approval_note: null,
      work_status_social: "planning",
    };
  }

  private requireSocialApproval(existing: DovrutConcept, patch: Partial<DovrutConcept>): void {
    if (existing.type !== "social_media") return;
    if (
      patch.approval_status === "approved" &&
      existing.approval_status !== "approved" &&
      isSocialContentMissing({ ...existing, ...patch })
    ) {
      throw new DovrutRuleError("אין עדיין תוכן לאשר: חסר טקסט או סרטון");
    }
    const next = patch.work_status_social;
    if (next !== "waiting_publish" && next !== "production" && next !== "approved") return;
    if (existing.work_status_social === next) return;
    if ((patch.approval_status ?? existing.approval_status) === "approved") return;
    throw new DovrutRuleError("אי אפשר להתקדם לפני אישור דו״צ");
  }

  /** Publishing an article needs every approval; publishAndArchive can go on with a reason. */
  private requireArticleApprovals(existing: DovrutConcept, patch: Partial<DovrutConcept>): void {
    if (existing.type !== "article_interview") return;
    const publishing =
      (patch.work_status_article === "approved" && existing.work_status_article !== "approved") ||
      (Boolean(patch.archived_at) && !existing.archived_at);
    if (!publishing) return;
    const missing = getMissingApprovals({
      ...existing,
      ...patch,
      approval_status: patch.approval_status ?? existing.approval_status,
    });
    if (missing.length === 0) return;
    throw new DovrutRuleError(
      `אי אפשר לפרסם לפני שכל האישורים התקבלו. חסר: ${missing
        .map(({ step }) => approverName(step))
        .join(", ")}`,
    );
  }

  /** Keeps the current approver valid when the list of required approvers is edited. */
  private recalculateApproval(
    existing: DovrutConcept,
    patch: Partial<DovrutConcept>,
  ): Partial<DovrutConcept> | null {
    const current = existing.approval_status;
    if (existing.type !== "article_interview" || !current) return null;
    if (patch.approval_status !== undefined) return null;
    const oldFlags = flagsFromConcept(existing);
    const newFlags = flagsFromConcept({
      ...existing,
      requires_branch_head: patch.requires_branch_head ?? existing.requires_branch_head,
      requires_deputy_commander:
        patch.requires_deputy_commander ?? existing.requires_deputy_commander,
      requires_chief_rabbi: patch.requires_chief_rabbi ?? existing.requires_chief_rabbi,
    });
    const oldFlow = buildApprovalFlow(oldFlags);
    const newFlow = buildApprovalFlow(newFlags);
    if (oldFlow.join() === newFlow.join()) return null;
    const work = existing.work_status_article ?? "planning";
    // Past the approvals: changing the list does not reopen them.
    if (current === "approved" && work !== "planning" && work !== "waiting_approvals") return null;

    const order = buildApprovalFlow({
      requires_branch_head: true,
      requires_deputy_commander: true,
      requires_chief_rabbi: true,
    });
    const currentIndex = order.indexOf(current);
    const next =
      newFlow.find(
        (step) => !oldFlow.includes(step) || order.indexOf(step) >= currentIndex,
      ) ?? "approved";
    if (next === current) return null;
    return {
      approval_status: next,
      ...(next === "approved" && work === "waiting_approvals" && patch.work_status_article === undefined
        ? { work_status_article: "production" as const }
        : {}),
    };
  }

  private withProjectName(row: DovrutConcept, projectName?: string): DovrutConcept {
    return { ...row, project_name: row.project_name ?? projectName };
  }

  public async delete(id: string, actorName: string, actorEmail?: string | null): Promise<boolean> {
    return this.softDelete(id, actorName, actorEmail);
  }

  public async softDelete(id: string, actorName: string, actorEmail?: string | null): Promise<boolean> {
    const existing = await this.getById(id);
    if (!existing) return false;
    const db = this.getDb();
    await this.writeLog({
      concept_id: id,
      project_id: existing.project_id,
      action_type: "deleted",
      details: existing.name,
      user_name: actorName,
      user_email: actorEmail ?? null,
    });
    const rows = await db<{ id: string }[]>`
      update dovrut_concepts
      set deleted_at = now(), updated_at = now()
      where id = ${id} and deleted_at is null
      returning id
    `;
    return rows.length > 0;
  }

  public async restore(id: string): Promise<boolean> {
    const db = this.getDb();
    const rows = await db<{ id: string }[]>`
      update dovrut_concepts
      set deleted_at = null, updated_at = now()
      where id = ${id} and deleted_at is not null
      returning id
    `;
    return rows.length > 0;
  }

  public async purge(id: string): Promise<boolean> {
    const db = this.getDb();
    await new DovrutFileService().removeOthers(id, null);
    const rows = await db<{ id: string }[]>`
      delete from dovrut_concepts where id = ${id} returning id
    `;
    return rows.length > 0;
  }

  public async touchOpened(id: string): Promise<void> {
    const db = this.getDb();
    await db`
      update dovrut_concepts
      set last_opened_at = now()
      where id = ${id} and deleted_at is null
    `;
  }

  public async expireUnopened(days = 90): Promise<number> {
    const db = this.getDb();
    const rows = await db<{ id: string }[]>`
      update dovrut_concepts
      set deleted_at = now(), updated_at = now()
      where deleted_at is null
        and archived_at is null
        and coalesce(work_status_article, work_status_social, 'planning') <> 'approved'
        and coalesce(last_opened_at, created_at) < now() - (${days}::int * interval '1 day')
      returning id
    `;
    return rows.length;
  }

  public async applyApproval(input: {
    conceptId: string;
    action: "approve" | "reject";
    approvalStep: DovrutApprovalStatus;
    notes?: string;
    rejectionReason?: string;
    /** The caller sends one notification for several items. */
    skipNotify?: boolean;
    /** updated_at of the item as the approver saw it. */
    expectedVersion?: string;
    actorName: string;
    actorEmail?: string | null;
  }): Promise<DovrutConcept> {
    const notes = input.notes?.trim() ?? "";

    const concept = await this.getById(input.conceptId);
    if (!concept) throw new Error("Concept not found");
    if (concept.deleted_at) throw new Error("Concept deleted");
    if (concept.archived_at) throw new Error("Concept archived");
    if (concept.approval_status !== input.approvalStep) {
      throw new Error("Approval step mismatch");
    }
    if (input.expectedVersion && !sameVersion(concept.updated_at, input.expectedVersion)) {
      throw new DovrutConflictError();
    }
    const workField =
      concept.type === "social_media" ? "work_status_social" : "work_status_article";

    if (input.action === "approve") {
      const next = getNextApprovalStatus(concept, input.approvalStep);
      if (!next) throw new Error("Already fully approved");
      const patch: Partial<DovrutConcept> = {
        approval_status: next,
        rejection_reason: "",
        rejected_at_step: "",
        last_approval_note: notes || null,
      };
      // Full chain approved → ביצוע (production), not פורסם. Social items have no briefing.
      if (next === "approved") {
        patch[workField] =
          concept.type === "social_media" || concept.briefing_done_at
            ? "waiting_publish"
            : "production";
      } else if (concept.work_status_article === "planning") {
        patch.work_status_article = "waiting_approvals";
      }
      const updated = await this.update(
        concept.id,
        patch,
        input.actorName,
        input.actorEmail,
        concept.updated_at,
      );
      await new DovrutApprovalTokenService().closeOpenTokens(concept.id);
      await this.writeLog({
        concept_id: concept.id,
        project_id: concept.project_id,
        action_type: "approval_changed",
        field_changed: "approval_status",
        old_value: input.approvalStep,
        new_value: next,
        details: notes || "אישור",
        user_name: input.actorName,
        user_email: input.actorEmail ?? null,
      });
      if (next === "approved") {
        if (!input.skipNotify) await this.notifyAdminsOfFullApproval([updated!]);
        const { syncLinkedTaskFromConcept } = await import(
          "@/modules/dovrut/lib/task-status-sync"
        );
        await syncLinkedTaskFromConcept(updated!);
      }
      return updated!;
    }

    const rejectionReason = input.rejectionReason?.trim() || notes || "נדחה ללא הערה";

    // Stays with the approver who rejected it; earlier approvals are kept.
    const updated = await this.update(
      concept.id,
      {
        [workField]: "waiting_approvals",
        rejection_reason: rejectionReason,
        rejected_at_step: input.approvalStep,
        last_rejection_date: new Date().toISOString(),
        last_approval_note: null,
        // It has to be sent to the same approver again.
        approval_dispatch_sent_at: null,
        briefing_done_at: null,
      },
      input.actorName,
      input.actorEmail,
      concept.updated_at,
    );
    await new DovrutApprovalTokenService().closeOpenTokens(concept.id);
    await this.writeLog({
      concept_id: concept.id,
      project_id: concept.project_id,
      action_type: "approval_changed",
      field_changed: "approval_status",
      old_value: input.approvalStep,
      new_value: input.approvalStep,
      details: `דחייה: ${rejectionReason}`,
      user_name: input.actorName,
      user_email: input.actorEmail ?? null,
    });
    if (updated) {
      const { syncLinkedTaskFromConcept } = await import(
        "@/modules/dovrut/lib/task-status-sync"
      );
      await syncLinkedTaskFromConcept(updated);
    }
    return updated!;
  }

  /** "המרואיינים תודרכו": yes moves ביצוע → ממתין לפרסום, no moves it back. */
  public async setBriefingDone(
    id: string,
    done: boolean,
    actorName: string,
    actorEmail?: string | null,
  ): Promise<DovrutConcept | null> {
    const existing = await this.getById(id);
    if (!existing || existing.deleted_at) return null;
    const patch: Partial<DovrutConcept> = {
      briefing_done_at: done ? new Date().toISOString() : null,
    };
    if (existing.type === "article_interview") {
      if (done && existing.work_status_article === "production") {
        patch.work_status_article = "waiting_publish";
      } else if (!done && existing.work_status_article === "waiting_publish") {
        patch.work_status_article = "production";
      }
    }
    return this.update(id, patch, actorName, actorEmail);
  }

  /** "פורסם": saves the link, marks the item as published and sends it to the archive. */
  public async publishAndArchive(
    id: string,
    link: string | null,
    actorName: string,
    actorEmail?: string | null,
    /** The reason for publishing an article before every approver answered. */
    withoutApprovalsNote?: string | null,
  ): Promise<DovrutConcept | null> {
    const existing = await this.getById(id);
    if (!existing || existing.deleted_at) return null;
    if (existing.type === "social_media" && existing.approval_status !== "approved") {
      throw new DovrutRuleError("אי אפשר לפרסם לפני אישור דו״צ");
    }
    const trimmed = link?.trim() ?? "";
    if (existing.type === "article_interview" && !trimmed) throw new Error("יש להזין קישור לפרסום");
    const archived_at = new Date().toISOString();
    const missing = existing.type === "article_interview" ? getMissingApprovals(existing) : [];
    const note = missing.length > 0 ? withoutApprovalsNote?.trim() : "";
    const updated = await this.update(
      id,
      existing.type === "article_interview"
        ? { link: trimmed, work_status_article: "approved", archived_at }
        : { work_status_social: "approved", archived_at },
      actorName,
      actorEmail,
      // The reason is about the approvals that are missing now.
      note ? existing.updated_at : undefined,
      { publishWithoutApprovals: Boolean(note) },
    );
    if (updated && note) {
      const names = missing.map(({ step }) => approverName(step)).join(", ");
      await this.writeLog({
        concept_id: id,
        project_id: existing.project_id,
        action_type: "approval_changed",
        field_changed: PUBLISHED_WITHOUT_APPROVAL,
        old_value: names,
        new_value: note,
        details: `פורסם בלי אישור ${names}: ${note}`,
        user_name: actorName,
        user_email: actorEmail ?? null,
      });
    }
    if (updated) {
      const { syncLinkedTaskFromConcept } = await import(
        "@/modules/dovrut/lib/task-status-sync"
      );
      await syncLinkedTaskFromConcept(updated);
    }
    return updated;
  }

  public async archive(
    id: string,
    actorName: string,
    actorEmail?: string | null,
  ): Promise<DovrutConcept | null> {
    const existing = await this.getById(id);
    if (!existing || existing.deleted_at) return null;
    const patch: Partial<DovrutConcept> = {
      archived_at: new Date().toISOString(),
    };
    if (existing.link) {
      if (existing.type === "article_interview") {
        patch.work_status_article = "approved";
      } else {
        patch.work_status_social = "approved";
      }
    }
    const updated = await this.update(id, patch, actorName, actorEmail);
    if (updated) {
      const { syncLinkedTaskFromConcept } = await import(
        "@/modules/dovrut/lib/task-status-sync"
      );
      await syncLinkedTaskFromConcept(updated);
    }
    return updated;
  }

  public async notifyAdminsOfFullApproval(concepts: DovrutConcept[]): Promise<void> {
    if (concepts.length === 0) return;
    const social = concepts.every((concept) => concept.type === "social_media");
    await this.notifyAdmins(
      [
        social ? "דוברות · אושר לפרסום" : "דוברות · אושר לביצוע",
        concepts.map((concept) => concept.name).join(" · "),
        social
          ? "הדו״צ אישר — ניתן לפרסם."
          : "כל שלבי האישור הושלמו — ניתן להמשיך לתדרוך.",
      ],
      concepts.length === 1
        ? `/dovrut/items/${concepts[0].id}`
        : `/dovrut/items?filter=${concepts[0].type === "social_media" ? "publish" : "briefing"}`,
    );
  }

  /** An item arrived through a form link and waits, as a draft, for someone to go over it. */
  public async notifyAdminsOfIntake(concept: DovrutConcept): Promise<void> {
    await this.notifyAdmins(
      [`דוברות · אייטם חדש מ${concept.intake_source}`, concept.name, "ממתין שתעברו עליו."],
      `/dovrut/items/${concept.id}`,
    );
  }

  /** Best effort: a notification that failed does not fail what it is about. */
  private async notifyAdmins(lines: string[], path: string): Promise<void> {
    try {
      const users = await new ModuleRoleService().listModuleUsers("dovrut");
      const adminIds = users.filter((u) => u.role === "admin").map((u) => u.user_id);
      if (adminIds.length === 0) return;
      const origin = AppUrls.getOrigin();
      const url = origin ? `${origin}${path}` : undefined;
      await new OneSignalService().sendDirectMessages(adminIds, lines.join("\n"), url);
    } catch (error) {
      console.error("[dovrut-notify]", error);
    }
  }

  public async listActivity(conceptId: string): Promise<DovrutActivityLog[]> {
    const db = this.getDb();
    return db<DovrutActivityLog[]>`
      select * from dovrut_activity_logs
      where concept_id = ${conceptId}
      order by created_at desc
    `;
  }

  /** Keep tasks.dovrut_concept_id in sync with concepts.linked_task_id. */
  private async syncTaskConceptLink(
    conceptId: string,
    previousTaskId: string | null | undefined,
    nextTaskId: string | null,
  ): Promise<void> {
    const db = this.getDb();
    if (previousTaskId && previousTaskId !== nextTaskId) {
      await db`
        update tasks
        set dovrut_concept_id = null, updated_at = now()
        where id = ${previousTaskId} and dovrut_concept_id = ${conceptId}
      `;
    }
    if (nextTaskId) {
      await db`
        update tasks
        set dovrut_concept_id = ${conceptId}, origin = 'dovrut', updated_at = now()
        where id = ${nextTaskId}
      `;
    }
  }

  private async writeLog(input: {
    concept_id: string | null;
    project_id: string | null;
    action_type: DovrutActivityLog["action_type"];
    field_changed?: string | null;
    old_value?: string | null;
    new_value?: string | null;
    details?: string | null;
    user_name: string;
    user_email: string | null;
  }): Promise<void> {
    const db = this.getDb();
    await db`
      insert into dovrut_activity_logs (
        concept_id, project_id, action_type, field_changed, old_value, new_value,
        details, user_name, user_email
      ) values (
        ${input.concept_id},
        ${input.project_id},
        ${input.action_type},
        ${input.field_changed ?? null},
        ${input.old_value ?? null},
        ${input.new_value ?? null},
        ${input.details ?? null},
        ${input.user_name},
        ${input.user_email}
      )
    `;
  }

  public async setWorkStatus(
    id: string,
    status: DovrutWorkStatus,
    actorName: string,
    actorEmail?: string | null,
    options?: { source?: "concept" | "task" },
  ): Promise<DovrutConcept | null> {
    const existing = await this.getById(id);
    if (!existing) return null;
    let updated: DovrutConcept | null;
    if (existing.type === "article_interview") {
      const patch: Partial<DovrutConcept> = { work_status_article: status };
      if (status === "waiting_approvals" && !existing.approval_status) {
        patch.approval_status = getInitialApprovalStatus(existing);
      }
      // Moved back before "ממתין לפרסום": the briefing has to be marked again.
      if (existing.work_status_article === "waiting_publish" && status !== "approved") {
        if (status !== "waiting_publish") patch.briefing_done_at = null;
      }
      updated = await this.update(id, patch, actorName, actorEmail);
    } else {
      updated = await this.update(id, { work_status_social: status }, actorName, actorEmail);
    }
    if (updated) {
      const { syncLinkedTaskFromConcept } = await import(
        "@/modules/dovrut/lib/task-status-sync"
      );
      await syncLinkedTaskFromConcept(updated, { source: options?.source });
    }
    return updated;
  }
}
