"use client";

import { useMemo } from "react";
import { toDateInputValue } from "@/modules/agam/lib/date-format";
import { currentCohortYear, yearbookTabLabel } from "@/modules/agam/lib/yearbook-months";
import type { AgamCycle } from "@/modules/agam/types";

export const chipBase = "rounded-full px-3.5 py-2 text-sm font-bold transition active:scale-[0.97]";
export const chipOn = "bg-accent-primary text-white shadow-[0_6px_16px_-8px_var(--accent-primary)]";
export const chipOff = "bg-surface-2 text-text-secondary hover:bg-surface-2/70 hover:text-text-primary";

export function chipClass(active: boolean): string {
  return `${chipBase} ${active ? chipOn : chipOff}`;
}

export function cycleSortKey(cycle: AgamCycle): string {
  return toDateInputValue(cycle.cycle_date) || "9999";
}

export function cycleYears(cycles: AgamCycle[]): number[] {
  const set = new Set<number>();
  for (const cycle of cycles) {
    if (!cycle.archived && cycle.cohort_year != null) set.add(Number(cycle.cohort_year));
  }
  return [...set].sort((a, b) => b - a);
}

/** Preselect: the upcoming yearbook, and its next cycle (or the last one when all are past). */
export function defaultCycleSelection(cycles: AgamCycle[]): { year: number | null; cycleId: string | null } {
  const years = cycleYears(cycles);
  if (years.length === 0) return { year: null, cycleId: null };
  const target = currentCohortYear();
  const year = years.includes(target)
    ? target
    : years.reduce((best, y) => (Math.abs(y - target) < Math.abs(best - target) ? y : best));
  const today = toDateInputValue(new Date());
  const inYear = cycles
    .filter((cycle) => !cycle.archived && cycle.cohort_year === year)
    .sort((a, b) => cycleSortKey(a).localeCompare(cycleSortKey(b)));
  const upcoming = inYear.find((cycle) => toDateInputValue(cycle.cycle_date) >= today);
  return { year, cycleId: (upcoming ?? inYear[inYear.length - 1])?.id ?? null };
}

function Label({ children }: { children: string }) {
  return <p className="mb-2 text-xs font-extrabold tracking-wide text-text-muted">{children}</p>;
}

/** Two-step picker: yearbook chips, then that yearbook's cycles. */
export function YearCyclePicker({
  cycles,
  year,
  cycleId,
  onChange,
}: {
  cycles: AgamCycle[];
  year: number | null;
  cycleId: string | null;
  onChange: (next: { year: number | null; cycleId: string | null }) => void;
}) {
  const years = useMemo(() => cycleYears(cycles), [cycles]);
  const inYear = useMemo(
    () =>
      cycles
        .filter((cycle) => !cycle.archived && cycle.cohort_year === year)
        .sort((a, b) => cycleSortKey(a).localeCompare(cycleSortKey(b))),
    [cycles, year],
  );

  if (years.length === 0) {
    return (
      <p className="rounded-2xl bg-amber-500/10 px-3.5 py-3 text-sm font-semibold text-amber-800 dark:text-amber-200">
        עדיין אין מחזורים. צרו שנתון או מחזור כדי לשייך מועמד.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <Label>שנתון</Label>
        <div className="flex flex-wrap gap-2">
          {years.map((value) => (
            <button
              key={value}
              type="button"
              className={chipClass(value === year)}
              onClick={() => {
                if (value === year) return;
                const first = cycles
                  .filter((cycle) => !cycle.archived && cycle.cohort_year === value)
                  .sort((a, b) => cycleSortKey(a).localeCompare(cycleSortKey(b)))[0];
                onChange({ year: value, cycleId: first?.id ?? null });
              }}
            >
              <span className="tabular-nums">{value}</span>
            </button>
          ))}
        </div>
      </div>
      <div>
        <Label>מחזור</Label>
        {inYear.length === 0 ? (
          <p className="text-sm font-semibold text-text-muted">אין מחזורים בשנתון זה.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {inYear.map((cycle) => (
              <button
                key={cycle.id}
                type="button"
                className={chipClass(cycle.id === cycleId)}
                onClick={() => onChange({ year, cycleId: cycle.id })}
              >
                {yearbookTabLabel(cycle.name, cycle.cycle_date)}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
