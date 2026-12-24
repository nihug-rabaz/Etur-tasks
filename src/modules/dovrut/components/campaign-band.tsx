"use client";

import { ChevronDown } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { rowClass, rowCountClass } from "@/modules/dovrut/components/project-accordion";

/**
 * Every row of the main list starts after this strip, so all of them have one width; only the
 * campaign names stand in it.
 */
const STRIP_WIDTH = "w-16 sm:w-28";

export function ListRow({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <section aria-label={label} className="flex min-w-0 gap-2 sm:gap-3">
      <div className={`${STRIP_WIDTH} shrink-0`} aria-hidden />
      <div className="min-w-0 flex-1 space-y-3">{children}</div>
    </section>
  );
}

/** The campaign name stands out on the right; it opens and closes the projects beside it. */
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
  const [open, setOpen] = useState(false);
  const panelId = useId();
  return (
    <section aria-label={`קמפיין ${name}`} className="flex min-w-0 gap-2 sm:gap-3">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className={`${STRIP_WIDTH} flex shrink-0 flex-col items-center rounded-2xl bg-[#d9d2f0] px-1 py-3 text-[#3d3277] shadow-[var(--shadow-soft)] transition hover:bg-[#cfc7ea] dark:bg-[#3b335f] dark:text-[#e4def9]`}
      >
        {/* Sticky: the name stays in sight while a long open project is scrolled. */}
        <span className="sticky top-20 flex w-full flex-col items-center gap-1">
          <span className="flex w-full flex-col text-center text-sm font-extrabold leading-tight sm:text-lg">
            {name
              .split(/\s+/)
              .filter(Boolean)
              .map((word, index) => (
                <span key={index} className="[overflow-wrap:anywhere]">
                  {word}{" "}
                </span>
              ))}
          </span>
          <ChevronDown
            size={18}
            aria-hidden
            className={`shrink-0 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
          />
        </span>
      </button>
      <div id={panelId} className="min-w-0 flex-1 space-y-3">
        {open ? (
          <>
            {children}
            {actions}
          </>
        ) : (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className={`${rowClass} h-full rounded-2xl shadow-[var(--shadow-soft)]`}
          >
            <span className="flex-1 text-base font-bold sm:text-lg">
              {projectCount === 1 ? "פרויקט אחד" : `${projectCount} פרויקטים`}
            </span>
            <span className={rowCountClass}>
              {itemCount === 1 ? "אייטם אחד" : `${itemCount} אייטמים`}
            </span>
          </button>
        )}
      </div>
    </section>
  );
}
