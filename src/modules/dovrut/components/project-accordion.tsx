"use client";

import { ChevronDown, Newspaper, Share2 } from "lucide-react";
import Link from "next/link";
import { useId, useState, type ReactNode } from "react";
import { ItemCard } from "@/modules/dovrut/components/item-card";
import type { DovrutConcept } from "@/modules/dovrut/types";
import { TONES } from "@/modules/dovrut/lib/ui";

/** One look for every row of the lists: a project, a closed campaign, items without a project. */
export const rowClass =
  "flex w-full items-center gap-3 bg-surface-1 px-4 py-3 text-start text-text-primary transition hover:bg-[#f6f4fc] dark:hover:bg-[#2c2745] sm:px-5";
export const rowCountClass =
  `shrink-0 rounded-full px-3 py-1 text-xs font-bold tabular-nums ${TONES.violet}`;

/** Articles on the right, social items on the left. On a phone, one under the other. */
export function ItemColumns({
  items,
  showProject = false,
}: {
  items: DovrutConcept[];
  showProject?: boolean;
}) {
  const columns = [
    { title: "כתבות ויח״צ", icon: Newspaper, rows: items.filter((item) => item.type === "article_interview") },
    { title: "סושיאל", icon: Share2, rows: items.filter((item) => item.type === "social_media") },
  ];
  return (
    <div className="grid items-start gap-4 md:grid-cols-2">
      {columns.map(({ title, icon: Icon, rows }) => (
        <section key={title} aria-label={title} className="min-w-0 space-y-3">
          <h3 className="grid grid-cols-[2.25rem_minmax(0,1fr)_2.25rem] items-center rounded-xl bg-surface-2/80 px-3 py-2 text-center text-base font-bold text-text-primary sm:text-lg">
            <Icon size={18} aria-hidden className="text-accent-primary" />
            {title}
            <span className="text-end text-sm font-bold tabular-nums text-text-secondary">
              {rows.length}
            </span>
          </h3>
          {rows.map((item) => (
            <ItemCard key={item.id} item={item} compact showProject={showProject} />
          ))}
          {rows.length === 0 ? (
            <p className="py-3 text-center text-sm text-text-secondary">אין אייטמים</p>
          ) : null}
        </section>
      ))}
    </div>
  );
}

/** A full-width coloured row that opens to the items under it. */
export function ProjectAccordion({
  title,
  subtitle,
  href,
  items,
  showProject,
  actions,
}: {
  title: string;
  subtitle?: string | null;
  href?: string;
  items: DovrutConcept[];
  showProject?: boolean;
  actions?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  return (
    <section className="overflow-hidden rounded-2xl bg-surface-1/70 shadow-[var(--shadow-soft)]">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className={rowClass}
      >
        <span className="min-w-0 flex-1">
          <span className="block break-words text-base font-bold leading-snug sm:text-lg">{title}</span>
          {subtitle ? (
            <span className="mt-0.5 line-clamp-1 text-xs font-semibold opacity-80">{subtitle}</span>
          ) : null}
        </span>
        <span className={rowCountClass}>
          {items.length === 1 ? "אייטם אחד" : `${items.length} אייטמים`}
        </span>
        <ChevronDown
          size={18}
          aria-hidden
          className={`shrink-0 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open ? (
        <div id={panelId} className="space-y-4 p-3 sm:p-4">
          <ItemColumns items={items} showProject={showProject} />
          {href || actions ? (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/5 pt-3 dark:border-white/10">
              {href ? (
                <Link href={href} className="px-1 text-sm font-bold text-accent-primary">
                  לדף הפרויקט ←
                </Link>
              ) : null}
              {actions}
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
