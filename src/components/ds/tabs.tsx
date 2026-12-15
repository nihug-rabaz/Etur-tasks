"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Count } from "./badge";
import { cx } from "./cx";

export type TabItem = {
  key: string;
  label: ReactNode;
  count?: number;
  icon?: ReactNode;
  /** Link tabs (navigation). Without href the tab is a button that calls onChange. */
  href?: string;
  disabled?: boolean;
};

/**
 * The single tab look of the system.
 *  - "pill": segmented control on a grey track — switches views of the same page (default).
 *  - "underline": quiet text tabs with an accent bar — filters inside a card.
 * Scrolls horizontally on small screens instead of wrapping.
 */
export function Tabs({
  items,
  value,
  onChange,
  variant = "pill",
  size = "md",
  label,
  className,
  fill = false,
}: {
  items: TabItem[];
  value: string;
  onChange?: (key: string) => void;
  variant?: "pill" | "underline";
  size?: "sm" | "md";
  /** Accessible name of the tab list. */
  label: string;
  className?: string;
  /** Stretch tabs to the full width (mobile segmented control). */
  fill?: boolean;
}) {
  const isNav = items.some((item) => item.href);
  const Wrapper = isNav ? "nav" : "div";
  return (
    <Wrapper
      aria-label={label}
      role={isNav ? undefined : "tablist"}
      className={cx(
        "ds-tabs ds-scroll-x flex max-w-full overflow-x-auto",
        variant === "pill" && "gap-0.5 rounded-full bg-surface-2 p-1 shadow-inset",
        variant === "pill" && !fill && "w-fit",
        variant === "underline" && "gap-1",
        className,
      )}
    >
      {items.map((item) => {
        const active = item.key === value;
        const classes = cx(
          "ds-tab ds-focus relative inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap font-bold transition",
          fill && "flex-1",
          variant === "pill" && (size === "sm" ? "rounded-full px-3 py-1.5 text-xs" : "rounded-full px-3.5 py-2 text-sm"),
          variant === "pill" &&
            (active
              ? "bg-text-primary text-surface-1 shadow-[0_4px_12px_-4px_rgba(22,24,29,0.45)]"
              : "text-text-secondary hover:bg-surface-1 hover:text-text-primary"),
          variant === "underline" && (size === "sm" ? "rounded-chip px-2.5 py-1.5 text-xs" : "rounded-chip px-3 py-2 text-sm"),
          variant === "underline" &&
            (active ? "text-text-primary" : "text-text-muted hover:bg-surface-2 hover:text-text-primary"),
          item.disabled && "pointer-events-none opacity-40",
        );
        const content = (
          <>
            {item.icon}
            {item.label}
            {item.count != null ? <Count value={item.count} active={active && variant === "pill"} /> : null}
            {variant === "underline" && active ? (
              <span aria-hidden className="absolute inset-x-2.5 -bottom-px h-0.5 rounded-full bg-accent-primary" />
            ) : null}
          </>
        );
        if (item.href) {
          return (
            <Link key={item.key} href={item.href} className={classes} data-variant={variant} data-active={active || undefined} aria-current={active ? "page" : undefined}>
              {content}
            </Link>
          );
        }
        return (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={active}
            data-variant={variant}
            data-active={active || undefined}
            disabled={item.disabled}
            className={classes}
            onClick={() => onChange?.(item.key)}
          >
            {content}
          </button>
        );
      })}
    </Wrapper>
  );
}
