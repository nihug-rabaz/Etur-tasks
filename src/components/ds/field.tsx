import { Search } from "lucide-react";
import {
  forwardRef,
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { cx } from "./cx";

/** White fill + inset hairline; the accent ring on focus comes from .ds-field. */
export const inputClass =
  "ds-field w-full rounded-control bg-surface-1 px-3 py-2.5 text-sm font-semibold text-text-primary transition placeholder:font-normal placeholder:text-text-muted disabled:opacity-60";

/** Label + control + hint/error, stacked. */
export function Field({
  label,
  hint,
  error,
  required,
  children,
  className,
  htmlFor,
}: {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  children: ReactNode;
  className?: string;
  htmlFor?: string;
}) {
  return (
    <div className={cx("flex min-w-0 flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-xs font-bold text-text-secondary">
        {label}
        {required ? <span className="ms-0.5 text-tone-danger-ink">*</span> : null}
      </label>
      {children}
      {error ? (
        <p className="text-2xs font-semibold text-tone-danger-ink">{error}</p>
      ) : hint ? (
        <p className="text-2xs text-text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input(
  { className, ...rest },
  ref,
) {
  return <input ref={ref} className={cx(inputClass, className)} {...rest} />;
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, ...rest }, ref) {
    return <textarea ref={ref} className={cx(inputClass, "min-h-24 leading-relaxed", className)} {...rest} />;
  },
);

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select(
  { className, children, ...rest },
  ref,
) {
  return (
    <select ref={ref} className={cx(inputClass, "cursor-pointer pe-8", className)} {...rest}>
      {children}
    </select>
  );
});

/** Search box with a leading icon. */
export function SearchField({
  className,
  label,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { label?: string }) {
  const id = useId();
  return (
    <div className={cx("relative min-w-0", className)}>
      <label htmlFor={id} className="sr-only">
        {label ?? rest.placeholder ?? "חיפוש"}
      </label>
      <Search
        size={16}
        aria-hidden
        className="pointer-events-none absolute inset-y-0 start-3 my-auto text-text-muted"
      />
      <input id={id} type="search" className={cx(inputClass, "ps-9")} {...rest} />
    </div>
  );
}
