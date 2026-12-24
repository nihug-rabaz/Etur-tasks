import type { ApprovalTrafficStep } from "@/modules/dovrut/lib/approval-traffic-light";

/** The emblem of whoever approves: the IDF spokesperson, or the rabbinate (מדור אומ״ץ). */
export function ApproverEmblem({ step }: { step: ApprovalTrafficStep }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={step === "waiting_spokesperson_officer" ? "/emblem-spokesperson.png" : "/emblem-omtz.png"}
      alt=""
      width={44}
      height={44}
      className="h-11 w-11 shrink-0 rounded-full bg-white object-contain p-1"
    />
  );
}
