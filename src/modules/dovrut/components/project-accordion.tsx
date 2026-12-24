"use client";

import { ChevronDown, Newspaper, Share2 } from "lucide-react";
import Link from "next/link";
import { useId, useState, type ReactNode } from "react";
import { ItemCard } from "@/modules/dovrut/components/item-card";
import type { DovrutConcept } from "@/modules/dovrut/types";

/** One look for every row of the lists: a project, a closed campaign, items without a project. */
export const rowClass =
  "flex w-full items-center gap-3 bg-violet-100 px-4 py-4 text-start text-violet-950 transition hover:brightness-[0.97] dark:bg-violet-950/60 dark:text-violet-100 sm:px-6";
export const rowCountClass =
  "shrink-0 rounded-full bg-white/60 px-3 py-1 text-sm font-extrabold tabular-nums dark:bg-white/10";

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
          <h3 className="grid grid-cols-[2.25rem_minmax(0,1fr)_2.25rem] items-center rounded-2xl bg-surface-2/80 px-3 py-2.5 text-center text-xl font-black text-text-primary sm:text-2xl">
            <Icon size={24} aria-hidden className="text-accent-primary" />
            {title}
            <span className="text-end text-base font-extrabold tabular-nums text-text-secondary">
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
    <section className="overflow-hidden rounded-3xl bg-surface-1/70 shadow-[var(--shadow-soft)]">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className={rowClass}
      >
        <span className="min-w-0 flex-1">
          <span className="block break-words text-lg font-black leading-snug">{title}</span>
          {subtitle ? (
            <span className="mt-0.5 line-clamp-1 text-xs font-semibold opacity-80">{subtitle}</span>
          ) : null}
        </span>
        <span className={rowCountClass}>
          {items.length === 1 ? "אייטם אחד" : `${items.length} אייטמים`}
        </span>
        <ChevronDown
          size={22}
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
