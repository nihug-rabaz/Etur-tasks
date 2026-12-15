import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "./cx";

/**
 * The one page title of the system: optional back link, kicker (module / context), title, subtitle,
 * an optional leading visual (logo / avatar) and actions. Actions wrap under the title on mobile.
 */
export function PageHeader({
  kicker,
  title,
  subtitle,
  media,
  actions,
  back,
  className,
  children,
}: {
  kicker?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  media?: ReactNode;
  actions?: ReactNode;
  back?: { href: string; label: string };
  className?: string;
  /** Extra row under the title (tabs, filters). */
  children?: ReactNode;
}) {
  return (
    <header className={cx("ds-page-header flex flex-col gap-3", className)}>
      {back ? (
        <Link
          href={back.href}
          className="ds-focus inline-flex w-fit items-center gap-1 rounded-chip text-xs font-bold text-text-muted transition hover:text-text-primary"
        >
          <ChevronRight size={14} />
          {back.label}
        </Link>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="flex min-w-0 items-center gap-3.5">
          {media}
          <div className="min-w-0">
            {kicker ? (
              <p className="ds-kicker truncate text-2xs font-bold uppercase tracking-[0.14em] text-text-muted">{kicker}</p>
            ) : null}
            <h1 className="ds-title truncate text-2xl font-extrabold tracking-tight text-text-primary sm:text-3xl">{title}</h1>
            {subtitle ? <p className="mt-0.5 text-sm text-text-secondary">{subtitle}</p> : null}
          </div>
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      {children}
    </header>
  );
}

/** Page container: same gutters and vertical rhythm on every screen. */
export function PageShell({
  width = "full",
  className,
  children,
}: {
  width?: "full" | "form" | "narrow";
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cx(
        "flex w-full flex-col gap-4 px-3 py-4 sm:gap-5 sm:px-4 lg:px-6",
        width === "form" && "mx-auto max-w-5xl",
        width === "narrow" && "mx-auto max-w-2xl",
        className,
      )}
    >
      {children}
    </div>
  );
}
