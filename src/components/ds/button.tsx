import Link from "next/link";
import { forwardRef, type ButtonHTMLAttributes, type ComponentProps, type ReactNode } from "react";
import { cx } from "./cx";

export type ButtonVariant = "primary" | "secondary" | "soft" | "ghost" | "danger" | "danger-soft";
export type ButtonSize = "sm" | "md" | "icon-sm" | "icon-md";

const base =
  "ds-focus inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap font-bold transition active:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-40";

const variants: Record<ButtonVariant, string> = {
  primary:
    "bg-accent-primary text-white shadow-[0_8px_18px_-10px_color-mix(in_srgb,var(--accent-primary)_75%,transparent)] hover:brightness-105",
  secondary: "bg-surface-1 text-text-primary shadow-card hover:bg-surface-2",
  soft: "bg-surface-2 text-text-primary hover:bg-tone-accent-soft hover:text-tone-accent-ink",
  ghost: "text-text-secondary hover:bg-surface-2 hover:text-text-primary",
  danger: "bg-tone-danger text-white hover:brightness-105",
  "danger-soft": "bg-tone-danger-soft text-tone-danger-ink hover:bg-tone-danger hover:text-white",
};

const sizes: Record<ButtonSize, string> = {
  sm: "min-h-8 rounded-chip px-3 py-1.5 text-xs",
  md: "min-h-10 rounded-control px-4 py-2 text-sm",
  "icon-sm": "h-8 w-8 rounded-chip text-xs",
  "icon-md": "h-10 w-10 rounded-control text-sm",
};

/** Class string for anything that should look like a button (links, labels, menu triggers). */
export function buttonClass({
  variant = "secondary",
  size = "md",
  className,
}: { variant?: ButtonVariant; size?: ButtonSize; className?: string } = {}): string {
  return cx(base, variants[variant], sizes[size], className);
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant, size, icon, className, children, type = "button", ...rest },
  ref,
) {
  return (
    <button ref={ref} type={type} className={buttonClass({ variant, size, className })} {...rest}>
      {icon}
      {children}
    </button>
  );
});

type ButtonLinkProps = ComponentProps<typeof Link> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
};

export function ButtonLink({ variant, size, icon, className, children, ...rest }: ButtonLinkProps) {
  return (
    <Link className={buttonClass({ variant, size, className })} {...rest}>
      {icon}
      {children}
    </Link>
  );
}
