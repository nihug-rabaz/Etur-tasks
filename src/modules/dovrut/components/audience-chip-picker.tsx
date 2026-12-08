"use client";

import { useMemo, useState } from "react";
import { DOVRUT_AUDIENCES } from "@/modules/dovrut/lib/audiences";

export function AudienceChipPicker({
  values,
  onChange,
  label = "קהלי יעד",
  options = DOVRUT_AUDIENCES as readonly string[],
}: {
  values: string[];
  onChange: (next: string[]) => void;
  label?: string;
  options?: readonly string[];
}) {
  const [adding, setAdding] = useState(false);

  const available = useMemo(
    () => options.filter((option) => !values.includes(option)),
    [options, values],
  );

  const add = (value: string) => {
    if (!value || values.includes(value)) return;
    onChange([...values, value]);
    if (available.length <= 1) setAdding(false);
  };

  const remove = (value: string) => {
    onChange(values.filter((item) => item !== value));
  };

  return (
    <fieldset className="rounded-xl bg-surface-2/50 p-3 sm:col-span-2">
      <legend className="mb-2 text-xs font-bold text-text-secondary">{label}</legend>
      <div className="flex flex-wrap items-center gap-2">
        {values.map((value) => (
          <span
            key={value}
            className="inline-flex items-center gap-1.5 rounded-2xl bg-violet-500/15 px-3 py-1.5 text-xs font-bold text-violet-800 dark:text-violet-200"
          >
            {value}
            <button
              type="button"
              aria-label={`הסר ${value}`}
              onClick={() => remove(value)}
              className="rounded-full px-1 opacity-70 hover:bg-violet-500/20 hover:opacity-100"
            >
              ×
            </button>
          </span>
        ))}
        {available.length > 0 ? (
          <button
            type="button"
            aria-label="הוסף קהל יעד"
            aria-expanded={adding}
            onClick={() => setAdding((open) => !open)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-2xl bg-surface-1 text-sm font-bold text-accent-primary shadow-[var(--shadow-soft)] ring-1 ring-black/5 transition hover:bg-accent-primary/10"
          >
            {adding ? "−" : "+"}
          </button>
        ) : null}
        {values.length === 0 && !adding ? (
          <p className="text-[11px] text-text-muted">עדיין לא נבחרו קהלים — לחצו +</p>
        ) : null}
      </div>
      {adding && available.length > 0 ? (
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {available.map((option) => (
            <li key={option}>
              <button
                type="button"
                onClick={() => add(option)}
                className="flex w-full items-center justify-between rounded-2xl bg-surface-1 px-3 py-2.5 text-start text-sm font-bold shadow-[var(--shadow-soft)] transition hover:ring-2 hover:ring-accent-primary/25"
              >
                <span>{option}</span>
                <span className="text-xs text-accent-primary">הוסף</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </fieldset>
  );
}
