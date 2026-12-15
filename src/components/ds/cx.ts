/** Joins class names, skipping falsy parts. */
export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

/** Status meaning → color tone. See src/styles/design-system.css. */
export type Tone = "neutral" | "success" | "warning" | "danger" | "info" | "accent" | "highlight";

/** Soft fill + readable ink, for chips, notices and section heads. */
export const toneSoftClass: Record<Tone, string> = {
  neutral: "bg-tone-neutral-soft text-tone-neutral-ink",
  success: "bg-tone-success-soft text-tone-success-ink",
  warning: "bg-tone-warning-soft text-tone-warning-ink",
  danger: "bg-tone-danger-soft text-tone-danger-ink",
  info: "bg-tone-info-soft text-tone-info-ink",
  accent: "bg-tone-accent-soft text-tone-accent-ink",
  highlight: "bg-tone-highlight-soft text-tone-highlight-ink",
};

/** Ink only (icons, small text on white). */
export const toneInkClass: Record<Tone, string> = {
  neutral: "text-tone-neutral-ink",
  success: "text-tone-success-ink",
  warning: "text-tone-warning-ink",
  danger: "text-tone-danger-ink",
  info: "text-tone-info-ink",
  accent: "text-tone-accent-ink",
  highlight: "text-tone-highlight-ink",
};

/** Solid base color (dots, bars). */
export const toneDotClass: Record<Tone, string> = {
  neutral: "bg-tone-neutral",
  success: "bg-tone-success",
  warning: "bg-tone-warning",
  danger: "bg-tone-danger",
  info: "bg-tone-info",
  accent: "bg-tone-accent",
  highlight: "bg-tone-highlight",
};
