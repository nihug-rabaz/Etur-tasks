"use client";

import { ChevronDown } from "lucide-react";
import type { ComponentType, ElementType, ReactNode } from "react";
import { cx, toneInkClass, type Tone } from "./cx";

type IconType = ComponentType<{ size?: number; className?: string; strokeWidth?: number }>;

/**
 * Card — the one surface for a block of content.
 *  - "card": white, hairline + soft shadow (default)
 *  - "muted": grey fill for nested blocks inside a card
 *  - "plain": no chrome (lists that already sit in a card)
 */
export function Card({
  as: As = "section",
  variant = "card",
  padding = "md",
  className,
  children,
  ...rest
}: {
  as?: ElementType;
  variant?: "card" | "muted" | "plain";
  padding?: "none" | "sm" | "md";
  className?: string;
  children: ReactNode;
} & Record<string, unknown>) {
  return (
    <As
      className={cx(
        "min-w-0",
        variant === "card" && "ds-card rounded-card bg-surface-1 shadow-card",
        variant === "muted" && "rounded-card bg-surface-2",
        padding === "sm" && "p-3",
        padding === "md" && "p-4 sm:p-5",
        className,
      )}
      {...rest}
    >
      {children}
    </As>
  );
}

/** Card header: icon + title (+ count, hint) on one side, actions on the other. Optionally collapsible. */
export function SectionHeader({
  icon: Icon,
  title,
  tone = "neutral",
  meta,
  action,
  open,
  onToggle,
  divided = true,
  level = "h2",
}: {
  icon?: IconType;
  title: ReactNode;
  tone?: Tone;
  meta?: ReactNode;
  action?: ReactNode;
  open?: boolean;
  onToggle?: () => void;
  divided?: boolean;
  level?: "h2" | "h3";
}) {
  const collapsible = Boolean(onToggle);
  const Heading = level;
  const titleBlock = (
    <span className="flex min-w-0 items-center gap-2.5">
      {Icon ? (
        <span
          className={cx(
            "ds-section-icon inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-chip bg-surface-2",
            toneInkClass[tone],
          )}
        >
          <Icon size={16} strokeWidth={2.2} />
        </span>
      ) : null}
      <Heading className="ds-section-title truncate text-base font-extrabold text-text-primary">{title}</Heading>
      {meta ? <span className="shrink-0 text-xs font-semibold text-text-muted">{meta}</span> : null}
    </span>
  );
  return (
    <header
      className={cx(
        "ds-section-head flex min-h-14 items-center justify-between gap-2 px-4 py-2.5 sm:px-5",
        divided && (!collapsible || open) && "ds-divider-b",
      )}
    >
      {collapsible ? (
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          className="ds-focus flex min-w-0 flex-1 items-center gap-2 rounded-chip text-start"
        >
          {titleBlock}
          <ChevronDown
            size={17}
            className={cx("ms-auto shrink-0 text-text-muted transition-transform duration-200", open && "rotate-180")}
          />
        </button>
      ) : (
        titleBlock
      )}
      {action ? <span className="flex shrink-0 items-center gap-1">{action}</span> : null}
    </header>
  );
}

/** Label/value list, like a paper file. */
export function KeyValueList({ children, className }: { children: ReactNode; className?: string }) {
  return <dl className={cx("ds-rows px-4 sm:px-5", className)}>{children}</dl>;
}

export function KeyValue({
  label,
  value,
  emphasis = false,
  stacked = false,
  children,
}: {
  label: ReactNode;
  value?: ReactNode;
  emphasis?: boolean;
  stacked?: boolean;
  children?: ReactNode;
}) {
  const empty = value == null || value === "" || value === "—";
  return (
    <div
      className={cx(
        "flex gap-x-3 gap-y-1 py-2.5",
        stacked ? "flex-col" : "flex-wrap items-baseline justify-between",
      )}
    >
      <dt className="shrink-0 text-xs font-semibold text-text-muted">{label}</dt>
      {children ?? (
        <dd
          className={cx(
            "min-w-0 text-sm font-bold",
            empty ? "text-text-muted/60" : emphasis ? "text-tone-accent-ink" : "text-text-primary",
            stacked ? "whitespace-pre-wrap leading-relaxed" : "text-start",
          )}
        >
          {empty ? "—" : value}
        </dd>
      )}
    </div>
  );
}
