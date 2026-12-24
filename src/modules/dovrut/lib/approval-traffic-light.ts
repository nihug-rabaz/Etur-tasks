import { approvalFlowOf, type ApprovalFlowItem } from "@/modules/dovrut/lib/approval-flows";
import type { DovrutApprovalStatus, DovrutConcept } from "@/modules/dovrut/types";

export type ApprovalTrafficLightStatus = "unsent" | "waiting" | "approved" | "rejected";

export type ApprovalTrafficStep = Extract<
  DovrutApprovalStatus,
  | "waiting_branch_head"
  | "waiting_deputy_commander"
  | "waiting_chief_rabbi"
  | "waiting_spokesperson_officer"
>;

export const APPROVAL_TRAFFIC_STEPS: ApprovalTrafficStep[] = [
  "waiting_branch_head",
  "waiting_deputy_commander",
  "waiting_chief_rabbi",
  "waiting_spokesperson_officer",
];

export const APPROVAL_ROLE_SHORT_LABELS: Record<ApprovalTrafficStep, string> = {
  waiting_branch_head: "רמ״ח",
  waiting_deputy_commander: "רמ״ט",
  waiting_chief_rabbi: "רבצ״ר",
  waiting_spokesperson_officer: "דו״צ",
};

/** Only the approvers this item needs, in order. */
export function getRequiredApprovalSteps(item: ApprovalFlowItem): ApprovalTrafficStep[] {
  return approvalFlowOf(item).filter((step): step is ApprovalTrafficStep => step !== "approved");
}

/** Rejected by the approver it still waits for, and not sent again yet. */
export function isRejected(
  item: Pick<DovrutConcept, "approval_status" | "rejected_at_step" | "approval_dispatch_sent_at">,
): boolean {
  return Boolean(
    item.rejected_at_step &&
      item.rejected_at_step === item.approval_status &&
      !item.approval_dispatch_sent_at,
  );
}

export function approverName(step: string | null | undefined): string {
  return APPROVAL_ROLE_SHORT_LABELS[step as ApprovalTrafficStep] ?? "מאשר";
}

/** The state of every required approver: approved, unsent, waiting or rejected. */
export function getApprovalTrafficLights(
  item: ApprovalFlowItem &
    Pick<DovrutConcept, "approval_status" | "rejected_at_step" | "approval_dispatch_sent_at">,
): Array<{ step: ApprovalTrafficStep; status: ApprovalTrafficLightStatus }> {
  const steps = getRequiredApprovalSteps(item);
  const current = steps.indexOf(item.approval_status as ApprovalTrafficStep);
  return steps.map((step, index) => {
    if (item.approval_status === "approved" || index < current) return { step, status: "approved" };
    if (index !== current) return { step, status: "unsent" };
    if (isRejected(item)) return { step, status: "rejected" };
    return { step, status: item.approval_dispatch_sent_at ? "waiting" : "unsent" };
  });
}

/** The approvers that have not approved yet. */
export function getMissingApprovals(item: Parameters<typeof getApprovalTrafficLights>[0]) {
  return getApprovalTrafficLights(item).filter((light) => light.status !== "approved");
}

/** field_changed of the activity row that keeps the reason for publishing without approvals. */
export const PUBLISHED_WITHOUT_APPROVAL = "published_without_approval";

export const TRAFFIC_LIGHT_LABELS: Record<ApprovalTrafficLightStatus, string> = {
  unsent: "טרם נשלח",
  waiting: "ממתין לאישור",
  approved: "אושר",
  rejected: "נדחה",
};
