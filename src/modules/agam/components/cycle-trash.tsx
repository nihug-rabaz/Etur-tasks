"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Loader2, RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Modal } from "@/components/ui/modal";
import { agamFetch } from "@/modules/agam/lib/agam-fetch";
import { yearbookTabLabel } from "@/modules/agam/lib/yearbook-months";
import type { AgamTrashedYear } from "@/modules/agam/types";

const dangerButton =
  "inline-flex items-center justify-center gap-1.5 rounded-lg bg-rose-700 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-rose-800 disabled:opacity-50 dark:bg-rose-600 dark:hover:bg-rose-500";
const quietButton =
  "inline-flex items-center justify-center gap-1.5 rounded-lg border border-border-weak/70 bg-surface-1 px-4 py-2.5 text-sm font-bold text-text-primary transition hover:bg-surface-2 disabled:opacity-50";

export async function trashAction(action: "trash" | "restore" | "purge", year: number): Promise<void> {
  await agamFetch("/api/agam/cycles/trash", { method: "POST", body: JSON.stringify({ action, year }) });
}

export async function fetchTrashedYears(): Promise<AgamTrashedYear[]> {
  const data = await agamFetch<{ years: AgamTrashedYear[] }>("/api/agam/cycles/trash");
  return data.years;
}

function timeAgo(iso: string): string {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return "נמחק היום";
  if (days === 1) return "נמחק אתמול";
  return `נמחק לפני ${days} ימים`;
}

/* ───────────── Right-click / long-press menu on a yearbook chip ───────────── */

export function YearContextMenu({
  point,
  year,
  onTrash,
  onClose,
}: {
  point: { x: number; y: number } | null;
  year: string;
  onTrash: () => void;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!point) return;
    const close = () => onClose();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("pointerdown", close);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
      window.removeEventListener("keydown", onKey);
    };
  }, [point, onClose]);

  if (!point || typeof document === "undefined") return null;
  const width = 232;
  const left = Math.max(8, Math.min(point.x, window.innerWidth - width - 8));
  const top = Math.max(8, Math.min(point.y, window.innerHeight - 110));

  return createPortal(
    <div
      role="menu"
      dir="rtl"
      onPointerDown={(event) => event.stopPropagation()}
      style={{ left, top, width }}
      className="fixed z-[120] overflow-hidden rounded-xl border border-border-weak/60 bg-surface-1 p-1 shadow-[0_18px_40px_-12px_rgba(22,24,29,0.35)] dark:bg-[#181a22]"
    >
      <p className="px-3 pb-1 pt-2 text-[11px] font-bold text-text-muted">שנתון {year}</p>
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onClose();
          onTrash();
        }}
        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-start text-sm font-bold text-rose-700 transition hover:bg-rose-500/10 dark:text-rose-300"
      >
        <Trash2 size={16} />
        העברה לסל המחזורים
      </button>
    </div>,
    document.body,
  );
}

/** Long-press (touch) → same menu as right-click. Returns a binder per item. */
export function useLongPress<T>(onLongPress: (point: { x: number; y: number }, payload: T) => void, delay = 550) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clear = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  return (payload: T) => ({
    onTouchStart: (event: React.TouchEvent) => {
      const touch = event.touches[0];
      clear();
      timer.current = setTimeout(() => onLongPress({ x: touch.clientX, y: touch.clientY }, payload), delay);
    },
    onTouchEnd: clear,
    onTouchMove: clear,
    onTouchCancel: clear,
  });
}

/* ───────────── Confirmation before moving a yearbook to the bin ───────────── */

export function TrashYearConfirm({
  year,
  cycleCount,
  candidateCount,
  busy,
  onConfirm,
  onClose,
}: {
  year: string | null;
  cycleCount: number;
  candidateCount: number;
  busy: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal
      open={year != null}
      onClose={busy ? () => undefined : onClose}
      title={`העברת שנתון ${year ?? ""} לסל`}
      subtitle="ניתן לשחזר בכל עת מסל המחזורים"
      size="md"
      footer={
        <>
          <button type="button" className={quietButton} disabled={busy} onClick={onClose}>
            ביטול
          </button>
          <button type="button" className={dangerButton} disabled={busy} onClick={onConfirm}>
            {busy ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
            העברה לסל
          </button>
        </>
      }
    >
      <div className="space-y-4" dir="rtl">
        <div className="flex items-start gap-3 rounded-lg border border-amber-700/40 bg-amber-500/[0.07] px-4 py-3.5 dark:border-amber-400/40">
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-700 dark:text-amber-300" />
          <p className="text-sm font-bold leading-relaxed text-text-primary">
            השנתון יוסתר מכל המסכים, כולל המחזורים והמועמדים שבו.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-lg bg-surface-2/60 px-4 py-3">
            <p className="text-2xl font-extrabold tabular-nums text-text-primary">{cycleCount}</p>
            <p className="text-xs font-semibold text-text-muted">מחזורים</p>
          </div>
          <div className="rounded-lg bg-surface-2/60 px-4 py-3">
            <p className="text-2xl font-extrabold tabular-nums text-text-primary">{candidateCount}</p>
            <p className="text-xs font-semibold text-text-muted">מועמדים משויכים</p>
          </div>
        </div>

        <ul className="space-y-2 text-sm leading-relaxed text-text-secondary">
          <li className="flex gap-2">
            <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-text-muted" />
            המועמדים לא נמחקים. הם חוזרים יחד עם השנתון כשמשחזרים אותו.
          </li>
          <li className="flex gap-2">
            <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-text-muted" />
            קישורי ההרשמה של המחזורים יפסיקו לעבוד עד לשחזור.
          </li>
        </ul>
      </div>
    </Modal>
  );
}

/* ───────────── The recycle bin ───────────── */

function TrashedYearCard({
  entry,
  busy,
  onRestore,
  onPurge,
}: {
  entry: AgamTrashedYear;
  busy: boolean;
  onRestore: () => void;
  onPurge: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  return (
    <li className="overflow-hidden rounded-xl border border-border-weak/60 bg-surface-1">
      <div className="flex items-start justify-between gap-3 border-b border-border-weak/50 bg-surface-2/40 px-4 py-3">
        <div>
          <p className="text-lg font-black tabular-nums tracking-tight text-text-primary">שנתון {entry.year}</p>
          <p className="mt-0.5 text-xs font-medium text-text-muted">
            {timeAgo(entry.deleted_at)} · {entry.cycles.length} מחזורים · {entry.candidate_count} מועמדים
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 px-4 pt-3">
        {entry.cycles.map((cycle) => (
          <span
            key={cycle.id}
            className="inline-flex items-center gap-1.5 rounded-md border border-border-weak/70 px-2 py-1 text-xs font-bold text-text-secondary"
          >
            {yearbookTabLabel(cycle.name, cycle.cycle_date)}
            <span className="tabular-nums text-text-muted">{cycle.candidate_count}</span>
          </span>
        ))}
      </div>

      {confirming ? (
        <div className="m-4 rounded-lg border border-rose-700/40 bg-rose-500/[0.06] px-3.5 py-3 dark:border-rose-400/40">
          <p className="text-sm font-bold leading-relaxed text-text-primary">
            למחוק את שנתון {entry.year} לצמיתות? לא ניתן לשחזר. המועמדים לא יימחקו, אבל יישארו בלי מחזור.
          </p>
          <div className="mt-3 flex gap-2">
            <button type="button" className={dangerButton} disabled={busy} onClick={onPurge}>
              {busy ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
              מחיקה לצמיתות
            </button>
            <button type="button" className={quietButton} disabled={busy} onClick={() => setConfirming(false)}>
              ביטול
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-2 px-4 py-3.5">
          <button
            type="button"
            disabled={busy}
            onClick={onRestore}
            className="inline-flex items-center gap-1.5 rounded-lg bg-text-primary px-4 py-2.5 text-sm font-bold text-surface-1 transition hover:opacity-90 disabled:opacity-50"
          >
            {busy ? <Loader2 size={15} className="animate-spin" /> : <RotateCcw size={15} />}
            שחזור
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => setConfirming(true)}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2.5 text-sm font-bold text-rose-700 transition hover:bg-rose-500/10 disabled:opacity-50 dark:text-rose-300"
          >
            <Trash2 size={15} />
            מחיקה לצמיתות
          </button>
        </div>
      )}
    </li>
  );
}

export function CycleTrashModal({
  open,
  onClose,
  onChanged,
  onRestored,
}: {
  open: boolean;
  onClose: () => void;
  /** Called whenever the bin content changed (new count). */
  onChanged: (count: number) => void;
  /** Called after a yearbook came back so the page can reload its data. */
  onRestored: (year: number) => void;
}) {
  const [years, setYears] = useState<AgamTrashedYear[] | null>(null);
  const [busyYear, setBusyYear] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      const next = await fetchTrashedYears();
      setYears(next);
      onChanged(next.length);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "טעינת הסל נכשלה");
      setYears([]);
    }
  }, [onChanged]);

  useEffect(() => {
    if (open) void load();
  }, [open, load]);

  const run = async (action: "restore" | "purge", year: number) => {
    setBusyYear(year);
    try {
      await trashAction(action, year);
      toast.success(action === "restore" ? `שנתון ${year} שוחזר` : `שנתון ${year} נמחק לצמיתות`);
      await load();
      if (action === "restore") onRestored(year);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "הפעולה נכשלה");
    } finally {
      setBusyYear(null);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="סל המחזורים"
      subtitle="שנתונים שנמחקו. אפשר לשחזר או למחוק לצמיתות."
      size="md"
      icon={<Trash2 size={20} className="shrink-0 text-text-secondary" />}
    >
      <div dir="rtl">
        {years == null ? (
          <div className="flex items-center justify-center gap-2 py-14 text-sm text-text-muted">
            <Loader2 size={16} className="animate-spin" />
            טוען…
          </div>
        ) : years.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-14 text-center">
            <Trash2 size={28} className="text-text-muted/60" />
            <p className="text-base font-extrabold text-text-primary">הסל ריק</p>
            <p className="max-w-xs text-sm leading-relaxed text-text-muted">
              שנתון שתמחקו יופיע כאן, ותוכלו לשחזר אותו בכל עת. למחיקה: קליק ימני (או לחיצה ארוכה) על השנתון.
            </p>
          </div>
        ) : (
          <ul className="space-y-3">
            {years.map((entry) => (
              <TrashedYearCard
                key={entry.year}
                entry={entry}
                busy={busyYear === entry.year}
                onRestore={() => void run("restore", entry.year)}
                onPurge={() => void run("purge", entry.year)}
              />
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
}
