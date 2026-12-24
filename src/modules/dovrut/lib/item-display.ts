import { APPROVAL_STATUS_LABELS, WORK_STATUS_LABELS } from "@/modules/dovrut/lib/approval-flows";
import { approverName, isRejected } from "@/modules/dovrut/lib/approval-traffic-light";
import type { DovrutConcept, DovrutWorkStatus } from "@/modules/dovrut/types";

export function itemWorkStatus(item: DovrutConcept): DovrutWorkStatus {
  return (
    (item.type === "article_interview" ? item.work_status_article : item.work_status_social) ??
    "planning"
  );
}

export function itemAudiences(item: DovrutConcept): string[] {
  if (item.target_audiences?.length) return item.target_audiences;
  return item.target_audience ? [item.target_audience] : [];
}

export function itemDomains(item: DovrutConcept): string[] {
  if (item.domains?.length) return item.domains;
  return item.domain ? [item.domain] : [];
}

export function isWaitingForApprover(item: DovrutConcept): boolean {
  return Boolean(
    item.approval_status &&
      item.approval_status !== "approved" &&
      !item.deleted_at &&
      !item.archived_at &&
      itemWorkStatus(item) !== "approved",
  );
}

/** Shown next to the name of a social item. */
export function socialKindLabel(item: Pick<DovrutConcept, "type" | "content_type">): string | null {
  if (item.type !== "social_media") return null;
  return isVideoItem(item) ? "סרטון" : "פוסט";
}

export function isVideoItem(item: Pick<DovrutConcept, "content_type">): boolean {
  return item.content_type === "video" || item.content_type === "reels";
}

/** A post without text, or a video item without a file: there is nothing to approve yet. */
export function isSocialContentMissing(
  item: Pick<DovrutConcept, "type" | "content_type" | "draft_text" | "draft_videos">,
): boolean {
  if (item.type !== "social_media") return false;
  return isVideoItem(item) ? !item.draft_videos?.length : !item.draft_text?.trim();
}

/** Sent in through a form link, and nobody accepted it yet. Until then it is a draft. */
export function isWaitingForAcceptance(item: DovrutConcept): boolean {
  return Boolean(item.intake_source) && item.is_draft && !item.archived_at;
}

/** Approved, but the interviewees were not briefed yet. */
export function isWaitingForBriefing(item: DovrutConcept): boolean {
  return (
    item.type === "article_interview" &&
    item.needs_briefing &&
    !item.briefing_done_at &&
    itemWorkStatus(item) === "production"
  );
}

/** What the item is waiting for right now, in a few words. */
export function itemStatusLabel(item: DovrutConcept): string {
  if (isWaitingForAcceptance(item)) return "ממתין לקבלה";
  const work = itemWorkStatus(item);
  if (isWaitingForApprover(item) && isRejected(item)) {
    return `נדחה על ידי ${approverName(item.rejected_at_step)}`;
  }
  if (work === "waiting_approvals" && isWaitingForApprover(item) && item.approval_status) {
    return APPROVAL_STATUS_LABELS[item.approval_status];
  }
  if (isWaitingForBriefing(item)) return "ממתין לתדרוך";
  return WORK_STATUS_LABELS[work];
}

export function itemStatusClass(item: DovrutConcept): string {
  if (isWaitingForAcceptance(item)) return "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200";
  if (isWaitingForApprover(item) && isRejected(item)) {
    return "bg-rose-500/15 text-rose-800 dark:text-rose-200";
  }
  switch (itemWorkStatus(item)) {
    case "waiting_approvals":
      return "bg-amber-500/15 text-amber-900 dark:text-amber-200";
    case "production":
      return "bg-sky-500/15 text-sky-800 dark:text-sky-200";
    case "waiting_publish":
      return "bg-violet-500/15 text-violet-800 dark:text-violet-200";
    case "approved":
      return "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200";
    default:
      return "bg-surface-2 text-text-secondary";
  }
}
