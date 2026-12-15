import type { ReactNode } from "react";
import { cx, toneDotClass, type Tone } from "./cx";

/** A number with its label (KPI). One look for every count in the system. */
export function Stat({
  label,
  value,
  hint,
  tone,
  className,
}: {
  label: ReactNode;
  value: ReactNode;
  hint?: ReactNode;
  tone?: Tone;
  className?: string;
}) {
  return (
    <div className={cx("flex min-w-0 flex-col gap-0.5 rounded-card bg-surface-2 px-3.5 py-3", className)}>
      <span className="flex items-center gap-1.5 truncate text-2xs font-bold text-text-muted">
        {tone ? <span aria-hidden className={cx("h-1.5 w-1.5 shrink-0 rounded-full", toneDotClass[tone])} /> : null}
        {label}
      </span>
      <span className="text-2xl font-extrabold leading-tight tabular-nums text-text-primary">{value}</span>
      {hint ? <span className="truncate text-2xs text-text-muted">{hint}</span> : null}
    </div>
  );
}

/** Inline label/value line for side columns. */
export function StatLine({ label, value }: { label: ReactNode; value: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 text-sm">
      <span className="text-text-muted">{label}</span>
      <span className="font-extrabold tabular-nums text-text-primary">{value}</span>
    </div>
  );
}

/** Initials avatar. */
export function Avatar({ name, size = "md", className }: { name: string; size?: "sm" | "md" | "lg"; className?: string }) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const initials =
    parts.length === 0 ? "?" : parts.length === 1 ? parts[0].slice(0, 2) : `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`;
  return (
    <span
      aria-hidden
      className={cx(
        "inline-flex shrink-0 items-center justify-center rounded-control bg-surface-2 font-extrabold tracking-wide text-text-secondary shadow-inset",
        size === "sm" && "h-8 w-8 text-2xs",
        size === "md" && "h-10 w-10 text-xs",
        size === "lg" && "h-14 w-14 text-base",
        className,
      )}
    >
      {initials}
    </span>
  );
}
