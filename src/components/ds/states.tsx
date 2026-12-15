import { AlertTriangle, Inbox, Loader2 } from "lucide-react";
import type { ComponentType, ReactNode } from "react";
import { cx } from "./cx";

type IconType = ComponentType<{ size?: number; className?: string }>;

/** Nothing to show yet — always says what is missing and, when possible, what to do. */
export function EmptyState({
  icon: Icon = Inbox,
  title,
  hint,
  action,
  compact = false,
  className,
}: {
  icon?: IconType;
  title: ReactNode;
  hint?: ReactNode;
  action?: ReactNode;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cx(
        "flex flex-col items-center justify-center text-center",
        compact ? "gap-1.5 py-6" : "gap-2 py-12",
        className,
      )}
    >
      <span
        className={cx(
          "inline-flex items-center justify-center rounded-full bg-surface-2 text-text-muted",
          compact ? "h-9 w-9" : "h-12 w-12",
        )}
      >
        <Icon size={compact ? 16 : 20} />
      </span>
      <p className="text-sm font-bold text-text-primary">{title}</p>
      {hint ? <p className="max-w-sm text-xs text-text-muted">{hint}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

/** Loading — spinner + the same word everywhere. */
export function LoadingState({ label = "טוען…", className }: { label?: string; className?: string }) {
  return (
    <div
      role="status"
      className={cx("flex items-center justify-center gap-2 py-12 text-sm font-semibold text-text-muted", className)}
    >
      <Loader2 size={16} className="animate-spin" />
      {label}
    </div>
  );
}

/** Grey placeholder blocks while a list loads. */
export function SkeletonRows({ rows = 4, className }: { rows?: number; className?: string }) {
  return (
    <div className={cx("flex flex-col gap-2", className)} aria-hidden>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="h-12 animate-pulse rounded-control bg-surface-2" />
      ))}
    </div>
  );
}

export function ErrorState({
  title = "משהו השתבש",
  hint,
  action,
  className,
}: {
  title?: ReactNode;
  hint?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx("flex flex-col items-center gap-2 py-12 text-center", className)}>
      <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-tone-danger-soft text-tone-danger-ink">
        <AlertTriangle size={20} />
      </span>
      <p className="text-sm font-bold text-text-primary">{title}</p>
      {hint ? <p className="max-w-sm text-xs text-text-muted">{hint}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
