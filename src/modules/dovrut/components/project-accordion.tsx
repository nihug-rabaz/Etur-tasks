"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { ItemCard } from "@/modules/dovrut/components/item-card";
import type { DovrutConcept } from "@/modules/dovrut/types";

const TONES = [
  { bar: "bg-violet-600", soft: "bg-violet-500/8" },
  { bar: "bg-cyan-700", soft: "bg-cyan-500/8" },
  { bar: "bg-emerald-700", soft: "bg-emerald-500/8" },
  { bar: "bg-orange-700", soft: "bg-orange-500/8" },
  { bar: "bg-rose-700", soft: "bg-rose-500/8" },
];

/** A full-width coloured tab that opens to the items under it. */
export function ProjectAccordion({
  title,
  subtitle,
  href,
  items,
  index,
  defaultOpen = false,
}: {
  title: string;
  subtitle?: string | null;
  href?: string;
  items: DovrutConcept[];
  index: number;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();
  const tone = TONES[index % TONES.length];
  return (
    <section className={`overflow-hidden rounded-3xl shadow-[var(--shadow-soft)] ${tone.soft}`}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className={`flex w-full items-center gap-3 px-4 py-4 text-start text-white transition hover:brightness-110 sm:px-6 ${tone.bar}`}
      >
        <span className="min-w-0 flex-1">
          <span className="block break-words text-lg font-black leading-snug">{title}</span>
          {subtitle ? (
            <span className="mt-0.5 line-clamp-1 text-xs font-semibold text-white/85">
              {subtitle}
            </span>
          ) : null}
        </span>
        <span className="shrink-0 rounded-full bg-white/20 px-3 py-1 text-sm font-extrabold tabular-nums">
          {items.length === 1 ? "אייטם אחד" : `${items.length} אייטמים`}
        </span>
        <ChevronDown
          size={22}
          aria-hidden
          className={`shrink-0 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open ? (
        <div id={panelId} className="space-y-3 p-3 sm:p-4">
          {items.map((item) => (
            <ItemCard key={item.id} item={item} compact />
          ))}
          {items.length === 0 ? (
            <p className="py-4 text-center text-sm text-text-secondary">אין אייטמים פעילים</p>
          ) : null}
          {href ? (
            <Link href={href} className="inline-block px-1 text-sm font-bold text-accent-primary">
              לדף הפרויקט ←
            </Link>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
