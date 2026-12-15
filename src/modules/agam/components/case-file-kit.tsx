"use client";

import Link from "next/link";
import { ChevronDown } from "lucide-react";
import type { ComponentType, ReactNode } from "react";
import { toneInkClass, type Tone } from "@/components/ds/cx";
import { StatLine } from "@/components/ds/stat";
import { Tabs } from "@/components/ds/tabs";

export type CaseTone = "sky" | "emerald" | "amber" | "rose" | "slate" | "violet";

/** Legacy tone names → design-system tones (src/styles/design-system.css). */
export const CASE_TONE: Record<CaseTone, Tone> = {
  sky: "info",
  emerald: "success",
  amber: "warning",
  rose: "danger",
  slate: "neutral",
  violet: "accent",
};

const TONE_HEAD: Record<CaseTone, string> = {
  sky: "bg-tone-info-soft",
  emerald: "bg-tone-success-soft",
  amber: "bg-tone-warning-soft",
  rose: "bg-tone-danger-soft",
  slate: "bg-surface-2/70",
  violet: "bg-tone-accent-soft",
};

const TONE_ICON: Record<CaseTone, string> = {
  sky: toneInkClass.info,
  emerald: toneInkClass.success,
  amber: toneInkClass.warning,
  rose: toneInkClass.danger,
  slate: toneInkClass.neutral,
  violet: toneInkClass.accent,
};

type IconType = ComponentType<{ size?: number; className?: string }>;

/** White card with soft shadow — the base surface of every block in the file. */
export const caseCardClass = "ds-card overflow-hidden rounded-card bg-surface-1 shadow-card";

export function CaseSectionHead({
  icon: Icon,
  title,
  tone = "slate",
  iconTone,
  action,
  centered = false,
  open,
  onToggle,
}: {
  icon: IconType;
  title: string;
  tone?: CaseTone;
  /** Icon color only (no background); defaults to `tone`. */
  iconTone?: CaseTone;
  action?: ReactNode;
  centered?: boolean;
  open?: boolean;
  onToggle?: () => void;
}) {
  const collapsible = Boolean(onToggle);
  return (
    <header
      className={`ds-section-head flex items-center gap-2 px-4 py-2.5 ${
        !collapsible || open
          ? "ds-divider-b"
          : ""
      } ${TONE_HEAD[tone]} ${centered ? "justify-center" : "justify-between"} ${
        collapsible ? "cursor-pointer select-none" : ""
      }`}
      onClick={onToggle}
      role={collapsible ? "button" : undefined}
      aria-expanded={collapsible ? open : undefined}
    >
      <span className="flex min-w-0 items-center gap-2">
        <Icon size={17} className={`ds-section-icon shrink-0 ${TONE_ICON[iconTone ?? tone]}`} />
        <h3 className="ds-section-title truncate text-base font-extrabold text-text-primary">{title}</h3>
      </span>
      {action || collapsible ? (
        <span className="flex shrink-0 items-center gap-1">
          {action ? (
            <span className="flex items-center gap-1" onClick={(event) => event.stopPropagation()}>
              {action}
            </span>
          ) : null}
          {collapsible ? (
            <ChevronDown
              size={17}
              className={`text-text-muted transition-transform duration-200 ${open ? "rotate-180" : ""}`}
            />
          ) : null}
        </span>
      ) : null}
    </header>
  );
}

/** One label/value line with a hairline under it, like a <dl> row in a paper file. */
export function CaseRow({
  label,
  value,
  emphasis = false,
  wide = false,
  children,
}: {
  label: string;
  value?: ReactNode;
  emphasis?: boolean;
  wide?: boolean;
  children?: ReactNode;
}) {
  const empty = value == null || value === "" || value === "—";
  return (
    <div
      className={`flex gap-x-3 gap-y-1 py-2.5 ${
        wide ? "flex-col" : "flex-wrap items-baseline justify-between"
      }`}
    >
      <dt className="shrink-0 text-xs font-semibold text-text-muted">{label}</dt>
      {children ?? (
        <dd
          className={`min-w-0 text-sm font-bold ${
            empty ? "text-text-muted/60" : emphasis ? "text-tone-accent-ink" : "text-text-primary"
          } ${wide ? "whitespace-pre-wrap leading-relaxed" : "text-start"}`}
        >
          {empty ? "—" : value}
        </dd>
      )}
    </div>
  );
}

export function CaseRows({ children }: { children: ReactNode }) {
  return <dl className="ds-rows px-4 pb-1 pt-0">{children}</dl>;
}

/** Round white icon button used in the hero action pill. */
export function HeroAction({
  icon: Icon,
  label,
  href,
  onClick,
  tone = "default",
}: {
  icon: IconType;
  label: string;
  href?: string;
  onClick?: () => void;
  tone?: "default" | "danger";
}) {
  const className = `inline-flex h-10 w-10 items-center justify-center rounded-full bg-surface-1 text-text-muted shadow-card transition hover:-translate-y-px ds-focus ${
    tone === "danger"
      ? "hover:bg-tone-danger-soft hover:text-tone-danger-ink"
      : "hover:bg-tone-accent-soft hover:text-tone-accent-ink"
  }`;
  if (href) {
    return (
      <Link href={href} className={className} title={label} aria-label={label}>
        <Icon size={17} />
      </Link>
    );
  }
  return (
    <button type="button" className={className} onClick={onClick} title={label} aria-label={label}>
      <Icon size={17} />
    </button>
  );
}

/** Segmented pill tabs — the design-system <Tabs> (pill). */
export function CasePillTabs({
  items,
}: {
  items: Array<{ key: string; label: string; href: string; active: boolean; count?: number }>;
}) {
  const active = items.find((item) => item.active)?.key ?? "";
  return (
    <Tabs
      label="תצוגות"
      value={active}
      items={items.map((item) => ({
        key: item.key,
        label: item.label,
        href: item.href,
        count: item.count != null && item.count > 0 ? item.count : undefined,
      }))}
    />
  );
}

/** Side-column key/value stat line ("נתוני התהליך"). */
export const SideStat = StatLine;
