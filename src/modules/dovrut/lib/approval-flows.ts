import type { DovrutApprovalStatus, DovrutConcept, DovrutWorkStatus } from "@/modules/dovrut/types";

export interface ApprovalRequirementFlags {
  requires_branch_head: boolean;
  requires_deputy_commander: boolean;
  requires_chief_rabbi: boolean;
}

export const DEFAULT_APPROVAL_FLAGS: ApprovalRequirementFlags = {
  requires_chief_rabbi: true,
  requires_deputy_commander: true,
  requires_branch_head: false,
};

export function buildApprovalFlow(flags: ApprovalRequirementFlags): DovrutApprovalStatus[] {
  const flow: DovrutApprovalStatus[] = [];
  if (flags.requires_branch_head) flow.push("waiting_branch_head");
  if (flags.requires_deputy_commander) flow.push("waiting_deputy_commander");
  if (flags.requires_chief_rabbi) flow.push("waiting_chief_rabbi");
  flow.push("approved");
  return flow;
}

export type ApprovalFlowItem = Pick<
  DovrutConcept,
  "type" | "requires_branch_head" | "requires_deputy_commander" | "requires_chief_rabbi"
>;

/** Social items are approved by the IDF spokesperson (דו״צ) only; articles by the rabbinate. */
export function approvalFlowOf(item: ApprovalFlowItem): DovrutApprovalStatus[] {
  if (item.type === "social_media") return ["waiting_spokesperson_officer", "approved"];
  return buildApprovalFlow(item);
}

export function getInitialApprovalStatus(item: ApprovalFlowItem): DovrutApprovalStatus {
  return approvalFlowOf(item)[0] ?? "approved";
}

export function getNextApprovalStatus(
  item: ApprovalFlowItem,
  current: DovrutApprovalStatus,
): DovrutApprovalStatus | null {
  const flow = approvalFlowOf(item);
  const index = flow.indexOf(current);
  if (index < 0 || index >= flow.length - 1) return null;
  return flow[index + 1] ?? null;
}

export const APPROVAL_STATUS_LABELS: Record<DovrutApprovalStatus, string> = {
  waiting_spokesperson_officer: "ממתין לדו״צ",
  waiting_branch_head: "ממתין לרמ״ח",
  waiting_deputy_commander: "ממתין לרמ״ט",
  waiting_chief_rabbi: "ממתין לרבצ״ר",
  waiting_command_rabbi: "ממתין לרב פיקוד",
  approved: "אושר",
};

export const DOMAIN_LABELS: Record<string, string> = {
  kashrut: "כשרות",
  halacha: "הלכה",
  reut: "רעות",
  tipuch: "טיפוח",
  lehaka: "להקה",
  zuq: "זו״ק",
  masan: "מסע\"ן",
  agam_hachsharot: "אג\"ם הכשרות",
  logistic: "לוגיסטיקה",
  field: "שדה",
};

export const WORK_STATUS_LABELS: Record<DovrutWorkStatus, string> = {
  planning: "תכנון",
  waiting_approvals: "ממתין לאישורים",
  production: "ביצוע",
  waiting_publish: "ממתין לפרסום",
  approved: "פורסם",
};

export const WORK_STATUS_ARTICLE_LABELS = WORK_STATUS_LABELS;
export const WORK_STATUS_SOCIAL_LABELS = WORK_STATUS_LABELS;

/** A social item has no briefing, so after the approval it only waits to be published. */
export function workStationsOf(type: DovrutConcept["type"]): DovrutWorkStatus[] {
  return type === "social_media"
    ? WORK_STATUS_ORDER.filter((status) => status !== "production")
    : WORK_STATUS_ORDER;
}

/** Stations on the axis. "approved" (פורסם) is not a station: a published item goes to the archive. */
export const WORK_STATUS_ORDER: DovrutWorkStatus[] = [
  "planning",
  "waiting_approvals",
  "production",
  "waiting_publish",
];
