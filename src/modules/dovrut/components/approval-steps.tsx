import { ChevronLeft } from "lucide-react";
import { Fragment } from "react";
import {
  APPROVAL_ROLE_SHORT_LABELS,
  TRAFFIC_LIGHT_LABELS,
  getApprovalTrafficLights,
  type ApprovalTrafficLightStatus,
} from "@/modules/dovrut/lib/approval-traffic-light";
import type { DovrutConcept } from "@/modules/dovrut/types";

const TONE: Record<ApprovalTrafficLightStatus, string> = {
  unsent: "border-slate-400/40 bg-slate-500/10 text-text-secondary",
  waiting: "border-amber-500/60 bg-amber-400/25 text-amber-950 dark:text-amber-100",
  approved: "border-emerald-600/50 bg-emerald-500/18 text-emerald-900 dark:text-emerald-200",
  rejected: "border-rose-600/50 bg-rose-500/18 text-rose-900 dark:text-rose-200",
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
            className={`flex aspect-square w-full max-w-28 min-w-0 flex-col items-center justify-center gap-1 rounded-2xl border-2 p-1 text-center ${TONE[status]}`}
          >
            <span className="text-lg font-black leading-tight sm:text-xl">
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
