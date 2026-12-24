import { ChevronLeft } from "lucide-react";
import { Fragment } from "react";
import {
  APPROVAL_ROLE_SHORT_LABELS,
  TRAFFIC_LIGHT_LABELS,
  getApprovalTrafficLights,
  type ApprovalTrafficLightStatus,
} from "@/modules/dovrut/lib/approval-traffic-light";
import type { DovrutConcept } from "@/modules/dovrut/types";
import { TONES } from "@/modules/dovrut/lib/ui";

const TONE: Record<ApprovalTrafficLightStatus, string> = {
  unsent: "border-black/8 bg-surface-2/70 text-text-secondary dark:border-white/10",
  waiting: `border-[#d9b36a]/60 ${TONES.amber}`,
  approved: `border-[#2f7d66]/35 ${TONES.emerald}`,
  rejected: "border-rose-600/30 bg-rose-500/10 text-rose-900 dark:text-rose-200",
};

/** The approvers as squares from right to left, in the order they are asked. */
export function ApprovalSteps({ item }: { item: DovrutConcept }) {
  const steps = getApprovalTrafficLights(item);
  if (steps.length === 0) {
    return <p className="text-sm text-text-secondary">האייטם לא דורש אישורי רבנות</p>;
  }
  return (
    <ol className="flex items-center gap-1 sm:gap-2">
      {steps.map(({ step, status }, index) => (
        <Fragment key={step}>
          {index > 0 ? (
            <li aria-hidden className="shrink-0 text-text-muted">
              <ChevronLeft size={20} />
            </li>
          ) : null}
          <li
            className={`flex aspect-square w-full max-w-24 min-w-0 flex-col items-center justify-center gap-1 rounded-2xl border p-1 text-center ${TONE[status]}`}
          >
            <span className="text-base font-bold leading-tight sm:text-lg">
              {APPROVAL_ROLE_SHORT_LABELS[step]}
            </span>
            <span className="text-[11px] font-bold leading-tight sm:text-xs">
              {TRAFFIC_LIGHT_LABELS[status]}
            </span>
          </li>
        </Fragment>
      ))}
    </ol>
  );
}
