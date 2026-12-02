"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { Drawer } from "@/components/ui/drawer";
import { chipClass } from "@/modules/agam/components/cycle-picker";
import { TimelineDatePicker } from "@/modules/agam/components/timeline-date-picker";
import { agamFetch } from "@/modules/agam/lib/agam-fetch";
import { fieldClass, primaryButtonClass, secondaryButtonClass } from "@/modules/agam/lib/ui";
import { YEARBOOK_MONTHS, currentCohortYear, yearbookCycleDate } from "@/modules/agam/lib/yearbook-months";
import type { AgamCycle } from "@/modules/agam/types";

export function CreateCycleDrawer({
  open,
  onOpenChange,
  onCreated,
  defaultCohortYear = "",
  years = [],
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (cycle: AgamCycle) => void;
  defaultCohortYear?: string;
  /** Existing yearbooks to choose from. */
  years?: number[];
}) {
  const [name, setName] = useState("");
  const [cycleDate, setCycleDate] = useState("");
  const [cohortYear, setCohortYear] = useState(defaultCohortYear);
  const [monthPick, setMonthPick] = useState<number | null>(null);
  const [otherYear, setOtherYear] = useState(false);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setCohortYear(defaultCohortYear);
      setOtherYear(false);
    }
  }, [open, defaultCohortYear]);

  const yearOptions = useMemo(() => {
    const set = new Set<number>(years);
    const selected = Number(cohortYear);
    if (Number.isInteger(selected) && selected > 0 && !otherYear) set.add(selected);
    return [...set].sort((a, b) => b - a);
  }, [years, cohortYear, otherYear]);

  const pickMonth = (month: number, label: string) => {
    const year = Number(cohortYear);
    setMonthPick(month);
    setName(label);
    if (Number.isInteger(year) && year > 0) setCycleDate(yearbookCycleDate(year, month));
  };

  const pickYear = (value: number) => {
    setOtherYear(false);
    setCohortYear(String(value));
    if (monthPick != null) setCycleDate(yearbookCycleDate(value, monthPick));
  };

  const submit = async () => {
    setSaving(true);
    try {
      const data = await agamFetch<{ cycle: AgamCycle }>("/api/agam/cycles", {
        method: "POST",
        body: JSON.stringify({
          name,
          cycleDate,
          cohortYear: cohortYear ? Number(cohortYear) : null,
          notes: notes || null,
        }),
      });
      toast.success("המחזור נוצר");
      onOpenChange(false);
      setName("");
      setCycleDate("");
      setMonthPick(null);
      setCohortYear(defaultCohortYear);
      setNotes("");
      onCreated?.(data.cycle);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "יצירה נכשלה");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Drawer open={open} onClose={() => onOpenChange(false)} title="מחזור חדש" subtitle="בחרו שנתון, חודש ותאריך">
      <div className="space-y-5">
        <div>
          <p className="mb-2 text-xs font-extrabold tracking-wide text-text-muted">שנתון</p>
          <div className="flex flex-wrap gap-2">
            {yearOptions.map((value) => (
              <button
                key={value}
                type="button"
                className={chipClass(!otherYear && Number(cohortYear) === value)}
                onClick={() => pickYear(value)}
              >
                <span className="tabular-nums">{value}</span>
              </button>
            ))}
            <button type="button" className={chipClass(otherYear)} onClick={() => setOtherYear(true)}>
              שנתון אחר
            </button>
          </div>
          {otherYear ? (
            <input
              type="number"
              dir="ltr"
              autoFocus
              className={`${fieldClass} mt-2 text-left`}
              placeholder="2028"
              value={cohortYear}
              onChange={(event) => setCohortYear(event.target.value)}
            />
          ) : null}
        </div>

        <div>
          <p className="mb-2 text-xs font-extrabold tracking-wide text-text-muted">חודש</p>
          <div className="flex flex-wrap gap-2">
            {YEARBOOK_MONTHS.map((slot) => (
              <button
                key={slot.month}
                type="button"
                className={chipClass(monthPick === slot.month)}
                onClick={() => pickMonth(slot.month, slot.name)}
              >
                {slot.name}
              </button>
            ))}
          </div>
        </div>

        <label className="block space-y-2 text-sm font-bold text-text-secondary">
          שם המחזור
          <input
            className={fieldClass}
            placeholder="לדוגמה: מחזור קיץ"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setMonthPick(null);
            }}
          />
        </label>
        <TimelineDatePicker value={cycleDate} onChange={setCycleDate} label="תאריך" />
        <label className="block space-y-2 text-sm font-bold text-text-secondary">
          הערות
          <textarea
            className={fieldClass}
            rows={3}
            placeholder="אופציונלי"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
        </label>
        <div className="ui-divider-top flex gap-2 pt-4">
          <button
            type="button"
            className={`${primaryButtonClass} flex-1`}
            disabled={saving || name.trim().length < 2 || !cycleDate || !cohortYear}
            onClick={() => void submit()}
          >
            {saving ? "יוצר…" : "יצירת מחזור"}
          </button>
          <button type="button" className={secondaryButtonClass} onClick={() => onOpenChange(false)}>
            ביטול
          </button>
        </div>
      </div>
    </Drawer>
  );
}

export function CreateYearbookDrawer({
  open,
  onOpenChange,
  existingYears,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  existingYears: number[];
  onCreated?: (created: AgamCycle[], year: number) => void;
}) {
  const suggested = useMemo(() => {
    const max = existingYears.length > 0 ? Math.max(...existingYears) : currentCohortYear() - 1;
    return max + 1;
  }, [existingYears]);
  const [year, setYear] = useState(suggested);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) setYear(suggested);
  }, [open, suggested]);

  const exists = existingYears.includes(year);

  const submit = async () => {
    setSaving(true);
    try {
      const data = await agamFetch<{ created: AgamCycle[] }>("/api/agam/cycles/ensure-year", {
        method: "POST",
        body: JSON.stringify({ cohortYear: year, explicit: true }),
      });
      toast.success(`שנתון ${year} נוצר`);
      onOpenChange(false);
      onCreated?.(data.created, year);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "יצירה נכשלה");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Drawer open={open} onClose={() => onOpenChange(false)} title="שנתון חדש" subtitle="ארבעה מחזורים קבועים בכל שנתון">
      <div className="space-y-6">
        <div className="flex items-center justify-center gap-4 rounded-3xl bg-surface-2/70 px-4 py-6">
          <button
            type="button"
            aria-label="שנה קודמת"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-1 text-text-primary shadow-sm transition hover:scale-105"
            onClick={() => setYear((value) => Math.max(2000, value - 1))}
          >
            <ChevronRight size={20} />
          </button>
          <span className="min-w-[6.5rem] text-center text-5xl font-black tabular-nums tracking-tight text-text-primary">
            {year}
          </span>
          <button
            type="button"
            aria-label="שנה הבאה"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-1 text-text-primary shadow-sm transition hover:scale-105"
            onClick={() => setYear((value) => Math.min(2100, value + 1))}
          >
            <ChevronLeft size={20} />
          </button>
        </div>

        <div>
          <p className="mb-2 text-xs font-extrabold tracking-wide text-text-muted">ייווצרו המחזורים</p>
          <div className="grid grid-cols-2 gap-2">
            {YEARBOOK_MONTHS.map((slot) => (
              <div
                key={slot.month}
                className="flex items-center justify-between rounded-2xl bg-surface-2/70 px-3.5 py-3 text-sm font-bold text-text-primary"
              >
                {slot.name}
                <span className="text-xs font-semibold tabular-nums text-text-muted" dir="ltr">
                  01/{String(slot.month).padStart(2, "0")}/{year}
                </span>
              </div>
            ))}
          </div>
        </div>

        {exists ? (
          <p className="rounded-2xl bg-amber-500/10 px-3.5 py-3 text-sm font-semibold text-amber-800 dark:text-amber-200">
            שנתון {year} כבר קיים.
          </p>
        ) : null}

        <div className="ui-divider-top flex gap-2 pt-4">
          <button
            type="button"
            className={`${primaryButtonClass} flex-1`}
            disabled={saving || exists}
            onClick={() => void submit()}
          >
            {saving ? "יוצר…" : `יצירת שנתון ${year}`}
          </button>
          <button type="button" className={secondaryButtonClass} onClick={() => onOpenChange(false)}>
            ביטול
          </button>
        </div>
      </div>
    </Drawer>
  );
}
