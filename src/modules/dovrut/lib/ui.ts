/**
 * Shared Dovrut UI tokens. One quiet look: a filled button only for the main action of a panel,
 * everything else is light, and colours are soft tints with dark text.
 */

export const TONES = {
  violet: "bg-[#e3ddf5] text-[#463a86] dark:bg-[#2c2745] dark:text-[#d6cff5]",
  amber: "bg-[#f8eedc] text-[#76531a] dark:bg-[#3a2f1c] dark:text-[#f0dcb4]",
  sky: "bg-[#e2edf5] text-[#2b5670] dark:bg-[#1e303d] dark:text-[#c3dcec]",
  emerald: "bg-[#e0f0e9] text-[#27614c] dark:bg-[#1c352c] dark:text-[#bfe3d4]",
  teal: "bg-[#dff0f0] text-[#245c60] dark:bg-[#1b3436] dark:text-[#bde0e2]",
} as const;

export const panelClass =
  "dashboard-glass rounded-2xl";

export const cardClass =
  "rounded-2xl bg-surface-2/60 p-4 shadow-sm";

export const listCardClass =
  "rounded-2xl bg-surface-1 shadow-[var(--shadow-soft)] transition hover:-translate-y-0.5 hover:shadow-md";

export const fieldClass =
  "w-full rounded-xl bg-surface-2 px-3 py-2.5 text-sm font-semibold text-text-primary outline-none focus:ring-2 focus:ring-accent-primary/30";

export const primaryButtonClass =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[#6b5bb5] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#5d4ea3] disabled:opacity-50";

/** Sending in WhatsApp. */
export const sendButtonClass =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[#2f7d66] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#276b57] disabled:opacity-50";

export const dangerButtonClass =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-rose-500/10 px-4 py-2 text-sm font-bold text-rose-800 transition hover:bg-rose-500/16 disabled:opacity-50 dark:text-rose-200";

export const secondaryButtonClass =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-surface-1 px-4 py-2 text-sm font-bold text-text-primary ring-1 ring-inset ring-black/10 transition hover:bg-surface-2 disabled:opacity-50 dark:ring-white/15";

export const softButtonClass =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[#ebe7f8] px-3 py-2 text-sm font-bold text-[#463a86] transition hover:bg-[#e0daf4] dark:bg-[#2c2745] dark:text-[#d6cff5]";

export const pillActiveClass =
  "rounded-full bg-[#6b5bb5] px-3 py-1.5 text-xs font-bold text-white transition";

export const pillIdleClass =
  "rounded-full bg-surface-2 px-3 py-1.5 text-xs font-bold text-text-primary transition hover:bg-accent-primary/12 hover:text-accent-primary";

export const linkAccentClass =
  "font-bold text-accent-primary transition hover:brightness-110";

export const emptyStateClass =
  "rounded-2xl bg-surface-2/60 px-4 py-10 text-center text-sm font-medium text-text-secondary";
