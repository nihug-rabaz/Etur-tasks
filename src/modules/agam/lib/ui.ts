/**
 * Officers (agam) class helpers — thin aliases over the design system
 * (tokens: src/styles/design-system.css, components: src/components/ds).
 * Prefer the components (<Card>, <Button>, <Tabs>…) in new code; these strings stay so the
 * ~40 files that use them get the same look without a rewrite.
 */
import { buttonClass } from "@/components/ds/button";
import { inputClass } from "@/components/ds/field";

/** Top-level block: white card, hairline + soft shadow. */
export const panelClass = "ds-card rounded-card bg-surface-1 shadow-card";

/** Nested block inside a card: grey fill, no chrome. */
export const cardClass = "rounded-control bg-surface-2 p-4";

/** Clickable record card (candidate, cycle). */
export const recordCardClass =
  "ds-card group block rounded-card bg-surface-1 text-start shadow-card transition hover:shadow-raised";

export const recordCardPadClass = "flex flex-col gap-4 p-4 sm:p-5";

/** Compact inner row / stat block */
export const innerCardClass = "flex flex-wrap items-center gap-2 rounded-control bg-surface-2 px-3 py-2";

/** Standard panel padding */
export const panelPadClass = "p-4 sm:p-5";

/** Inputs — white fill + inset hairline, accent ring on focus */
export const fieldClass = inputClass;

export const primaryButtonClass = buttonClass({ variant: "primary" });

export const secondaryButtonClass = buttonClass({ variant: "secondary" });

export const chipClass = buttonClass({ variant: "secondary", size: "sm", className: "gap-1.5 px-2.5" });

export const dangerChipClass = buttonClass({ variant: "danger-soft", size: "sm", className: "gap-1.5 px-2.5" });

export const iconChipClass = buttonClass({ variant: "secondary", size: "icon-sm" });

export const dangerIconChipClass = buttonClass({ variant: "danger-soft", size: "icon-sm" });

/** Page shell — same gutters and rhythm as <PageShell> */
export const pageShellClass = "flex w-full flex-col gap-4 px-3 py-4 sm:gap-5 sm:px-4 lg:px-6";

/** Form pages (interview / evaluation) */
export const formShellClass = "mx-auto flex w-full max-w-5xl flex-col gap-5 px-3 py-4 sm:px-4";

/** Quiet text tabs (prefer <Tabs variant="underline">) */
export const quietTabActiveClass =
  "relative shrink-0 rounded-chip px-3 py-1.5 text-xs font-bold text-text-primary";
export const quietTabIdleClass =
  "relative shrink-0 rounded-chip px-3 py-1.5 text-xs font-bold text-text-muted transition hover:bg-surface-2 hover:text-text-primary";

/** Hairline row/section divider (CSS borders are globally transparent) */
export const dividerClass = "ds-divider-b";
export const dividerTopClass = "ds-divider-t";
