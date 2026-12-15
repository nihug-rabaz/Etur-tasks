import type { ReactNode } from "react";
import { cx, toneDotClass, toneSoftClass, type Tone } from "./cx";

/** Small status chip. The tone carries the meaning; the text carries the word. */
export function Badge({
  tone = "neutral",
  size = "sm",
  dot = false,
  icon,
  className,
  children,
  title,
}: {
  tone?: Tone;
  size?: "xs" | "sm" | "md";
  dot?: boolean;
  icon?: ReactNode;
  className?: string;
  children: ReactNode;
  title?: string;
}) {
  return (
    <span
      title={title}
      data-tone={tone}
      className={cx(
        "ds-badge inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full font-bold",
        size === "xs" && "px-1.5 py-px text-2xs",
        size === "sm" && "px-2 py-0.5 text-2xs",
        size === "md" && "px-2.5 py-1 text-xs",
        toneSoftClass[tone],
        className,
      )}
    >
      {dot ? <span aria-hidden className={cx("h-1.5 w-1.5 rounded-full", toneDotClass[tone])} /> : null}
      {icon}
      {children}
    </span>
  );
}

/** Counter next to a label (tabs, section heads). */
export function Count({ value, active = false }: { value: number | string; active?: boolean }) {
  return (
    <span
      className={cx(
        "inline-flex min-w-5 items-center justify-center rounded-full px-1.5 text-2xs font-extrabold tabular-nums",
        active ? "bg-white/20 text-current" : "bg-surface-2 text-text-muted",
      )}
    >
      {value}
    </span>
  );
}
