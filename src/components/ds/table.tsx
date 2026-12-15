import type { HTMLAttributes, ReactNode, TdHTMLAttributes, ThHTMLAttributes } from "react";
import { cx } from "./cx";

/**
 * Data table. Wide tables scroll inside their card instead of breaking the page;
 * for lists that must read well on a phone, pair it with a card list under `md` (see agam roster).
 */
export function Table({ children, className, minWidth }: { children: ReactNode; className?: string; minWidth?: string }) {
  return (
    <div className={cx("ds-scroll-x w-full overflow-x-auto", className)}>
      <table className="w-full border-separate border-spacing-0 text-sm" style={minWidth ? { minWidth } : undefined}>
        {children}
      </table>
    </div>
  );
}

export function THead({ children }: { children: ReactNode }) {
  return <thead className="bg-surface-2/70">{children}</thead>;
}

export function TH({ className, children, ...rest }: ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      scope="col"
      className={cx(
        "whitespace-nowrap px-3 py-2.5 text-start text-2xs font-bold uppercase tracking-wide text-text-muted first:ps-4 last:pe-4 sm:first:ps-5 sm:last:pe-5",
        className,
      )}
      {...rest}
    >
      {children}
    </th>
  );
}

export function TR({
  className,
  children,
  interactive = false,
  ...rest
}: HTMLAttributes<HTMLTableRowElement> & { interactive?: boolean }) {
  return (
    <tr
      className={cx(
        "[&>td]:shadow-[inset_0_1px_0_var(--ds-divider)]",
        interactive && "cursor-pointer transition hover:bg-surface-2/60",
        className,
      )}
      {...rest}
    >
      {children}
    </tr>
  );
}

export function TD({ className, children, ...rest }: TdHTMLAttributes<HTMLTableCellElement>) {
  return (
    <td
      className={cx("px-3 py-3 align-middle text-text-primary first:ps-4 last:pe-4 sm:first:ps-5 sm:last:pe-5", className)}
      {...rest}
    >
      {children}
    </td>
  );
}
