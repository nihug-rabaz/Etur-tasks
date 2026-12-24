"use client";

import { Check } from "lucide-react";
import type { ApprovalRequirementFlags } from "@/modules/dovrut/lib/approval-flows";
import { TONES } from "@/modules/dovrut/lib/ui";

const APPROVERS = [
  { key: "requires_branch_head", label: "רמ״ח", hint: "רשות" },
  { key: "requires_deputy_commander", label: "רמ״ט", hint: "ברירת מחדל" },
  { key: "requires_chief_rabbi", label: "רבצ״ר", hint: "ברירת מחדל" },
] as const;

export function ApproverPicker({
  value,
  onChange,
}: {
  value: ApprovalRequirementFlags;
  onChange: (value: ApprovalRequirementFlags) => void;
}) {
  return (
    <fieldset className="min-w-0 sm:col-span-2">
      <legend className="mb-2 text-xs font-bold text-text-secondary">אישורים נדרשים</legend>
      <div className="grid grid-cols-3 gap-2">
        {APPROVERS.map(({ key, label, hint }) => (
          <button
            key={key}
            type="button"
            aria-pressed={value[key]}
            onClick={() => onChange({ ...value, [key]: !value[key] })}
            className={`relative rounded-xl border px-2 py-2.5 text-center transition ${
              value[key]
                ? `border-[#2f7d66]/50 ${TONES.emerald}`
                : "border-transparent bg-surface-2 text-text-secondary"
            }`}
          >
            {value[key] ? (
              <Check size={15} aria-hidden className="absolute start-2 top-2" strokeWidth={3} />
            ) : null}
            <span className="block text-base font-bold">{label}</span>
            <span className="block text-[11px] font-semibold opacity-80">{hint}</span>
          </button>
        ))}
      </div>
    </fieldset>
  );
}
