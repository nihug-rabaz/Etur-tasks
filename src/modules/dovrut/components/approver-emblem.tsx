import type { ApprovalTrafficStep } from "@/modules/dovrut/lib/approval-traffic-light";

/** The emblem of whoever approves: the IDF spokesperson, or the military rabbinate. */
export function ApproverEmblem({
  step,
  small = false,
}: {
  step: ApprovalTrafficStep;
  small?: boolean;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={step === "waiting_spokesperson_officer" ? "/emblem-spokesperson.png" : "/emblem-rabbinate.png"}
      alt=""
      width={44}
      height={44}
      className={`shrink-0 rounded-full bg-white object-contain p-0.5 ${small ? "h-7 w-7" : "h-10 w-10"}`}
    />
  );
}
