"use client";

import { ChevronDown } from "lucide-react";
import { useId, useState, type ReactNode } from "react";

/** The campaign name as a band on the right edge; it opens and closes the projects beside it. */
export function CampaignBand({
  name,
  projectCount,
  itemCount,
  actions,
  children,
}: {
  name: string;
  projectCount: number;
  itemCount: number;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(true);
  const panelId = useId();
  return (
    <section
      aria-label={`קמפיין ${name}`}
      className="flex min-w-0 overflow-hidden rounded-3xl bg-surface-1/60 shadow-[var(--shadow-soft)]"
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="flex min-h-40 w-12 shrink-0 flex-col items-center gap-2 bg-indigo-100 px-1 py-4 text-indigo-950 transition hover:brightness-[0.97] dark:bg-indigo-950/70 dark:text-indigo-100 sm:w-16"
      >
        <ChevronDown
          size={20}
          aria-hidden
          className={`shrink-0 transition-transform duration-200 ${open ? "" : "rotate-90"}`}
        />
        <span className="line-clamp-2 max-h-72 min-h-0 flex-1 rotate-180 text-center text-base font-black leading-tight [writing-mode:vertical-rl] sm:text-lg">
          {name}
        </span>
      </button>
      <div id={panelId} className="min-w-0 flex-1 space-y-3 p-3 sm:p-4">
        {open ? (
          <>
            {children}
            {actions}
          </>
        ) : (
          <button type="button" onClick={() => setOpen(true)} className="w-full text-start">
            <span className="block break-words text-lg font-black text-text-primary">{name}</span>
            <span className="text-sm text-text-secondary">
              {projectCount} פרויקטים · {itemCount} אייטמים
            </span>
          </button>
        )}
      </div>
    </section>
  );
}
