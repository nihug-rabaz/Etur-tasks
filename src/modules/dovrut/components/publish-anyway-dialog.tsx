"use client";

import { TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  approverName,
  getMissingApprovals,
  TRAFFIC_LIGHT_LABELS,
} from "@/modules/dovrut/lib/approval-traffic-light";
import { fieldClass, secondaryButtonClass } from "@/modules/dovrut/lib/ui";
import type { DovrutConcept } from "@/modules/dovrut/types";

/** An article was published before every approver answered: say so, and ask for the reason. */
export function PublishAnywayDialog({
  concept,
  busy,
  onConfirm,
  onClose,
}: {
  concept: DovrutConcept;
  busy: boolean;
  onConfirm: (note: string) => void;
  onClose: () => void;
}) {
  const [note, setNote] = useState("");

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <div
      dir="rtl"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="publish-anyway-title"
      aria-describedby="publish-anyway-text"
      className="fixed inset-0 z-[120] flex items-center justify-center p-4 print:hidden"
    >
      <button
        type="button"
        aria-label="ביטול"
        className="absolute inset-0 bg-black/50"
        onClick={onClose}
      />
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (note.trim()) onConfirm(note.trim());
        }}
        className="relative max-h-full w-full max-w-md space-y-4 overflow-y-auto rounded-3xl bg-surface-1 p-5 shadow-2xl"
      >
        <div className="flex items-center gap-3">
          <span className="rounded-2xl bg-amber-500/20 p-2.5 text-amber-800 dark:text-amber-200">
            <TriangleAlert size={24} aria-hidden />
          </span>
          <h2 id="publish-anyway-title" className="text-xl font-black text-text-primary">
            לא כל האישורים התקבלו
          </h2>
        </div>
        <div id="publish-anyway-text" className="space-y-2 text-sm text-text-secondary">
          <p>אי אפשר לפרסם כתבה לפני שכל המאשרים אישרו. עדיין חסר אישור של:</p>
          <ul className="space-y-1.5">
            {getMissingApprovals(concept).map(({ step, status }) => (
              <li
                key={step}
                className="flex items-center justify-between gap-2 rounded-xl bg-surface-2 px-3 py-2 font-bold text-text-primary"
              >
                {approverName(step)}
                <span className="text-xs text-text-secondary">{TRAFFIC_LIGHT_LABELS[status]}</span>
              </li>
            ))}
          </ul>
          <p>אם הכתבה כבר פורסמה בטעות, אפשר לסגור אותה בכל זאת עם הערה.</p>
        </div>
        <label className="block text-sm font-bold text-text-primary">
          למה מפרסמים בלי כל האישורים?
          <textarea
            autoFocus
            required
            maxLength={1000}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="לדוגמה: המרואיין התראיין לפני שתודרך"
            className={`${fieldClass} mt-1.5 min-h-24`}
          />
        </label>
        <div className="grid gap-2 sm:grid-cols-2">
          <button type="button" onClick={onClose} className={secondaryButtonClass}>
            ביטול
          </button>
          <button
            type="submit"
            disabled={busy || !note.trim()}
            className="rounded-xl bg-amber-700 px-4 py-2.5 text-sm font-extrabold text-white transition hover:brightness-110 disabled:opacity-50"
          >
            פרסם בכל זאת
          </button>
        </div>
      </form>
    </div>,
    document.body,
  );
}
