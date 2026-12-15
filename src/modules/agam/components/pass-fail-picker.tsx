"use client";

import { Check, X } from "lucide-react";

export function PassFailPicker({
  value,
  onChange,
  label = "החלטה",
}: {
  value: boolean | null;
  onChange: (next: boolean) => void;
  label?: string;
}) {
  return (
    <div className="space-y-1.5">
      <span className="text-2xs font-semibold text-text-muted">{label}</span>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onChange(true)}
          className={`inline-flex h-12 items-center justify-center gap-2 rounded-2xl text-sm font-extrabold transition ${
            value === true
              ? "bg-tone-success text-white shadow-sm"
              : "bg-surface-2 text-text-primary hover:bg-tone-success/15"
          }`}
        >
          <Check size={16} strokeWidth={2.5} />
          עבר
        </button>
        <button
          type="button"
          onClick={() => onChange(false)}
          className={`inline-flex h-12 items-center justify-center gap-2 rounded-2xl text-sm font-extrabold transition ${
            value === false
              ? "bg-tone-danger text-white shadow-sm"
              : "bg-surface-2 text-text-primary hover:bg-tone-danger/15"
          }`}
        >
          <X size={16} strokeWidth={2.5} />
          לא עבר
        </button>
      </div>
    </div>
  );
}

export function PassFailBadge({ value }: { value: boolean | null | undefined }) {
  if (value == null) return null;
  return (
    <span
      className={`rounded-full px-2.5 py-1 text-xs font-extrabold ${
        value
          ? "bg-tone-success/15 text-tone-success-ink"
          : "bg-tone-danger/15 text-tone-danger-ink"
      }`}
    >
      {value ? "עבר" : "לא עבר"}
    </span>
  );
}
