"use client";

import { useEffect, useRef, useState, type ComponentType } from "react";
import { BookMarked, CalendarPlus, Plus, UserPlus } from "lucide-react";
import { CreateCandidateDrawer } from "@/modules/agam/components/create-drawers";
import { CreateCycleDrawer, CreateYearbookDrawer } from "@/modules/agam/components/create-cycle-drawer";
import { cycleYears, defaultCycleSelection } from "@/modules/agam/components/cycle-picker";
import type { AgamCycle } from "@/modules/agam/types";

type Action = "candidate" | "cycle" | "yearbook";

const ITEMS: Array<{
  id: Action;
  title: string;
  hint: string;
  icon: ComponentType<{ size?: number; className?: string }>;
  tone: string;
}> = [
  {
    id: "candidate",
    title: "צור מועמד",
    hint: "פתיחת תיק במחזור קיים",
    icon: UserPlus,
    tone: "bg-tone-info/15 text-tone-info-ink",
  },
  {
    id: "cycle",
    title: "צור מחזור",
    hint: "הוספת מחזור לשנתון",
    icon: CalendarPlus,
    tone: "bg-tone-accent/15 text-tone-accent-ink",
  },
  {
    id: "yearbook",
    title: "צור שנתון",
    hint: "שנה חדשה עם ארבעה מחזורים",
    icon: BookMarked,
    tone: "bg-tone-success/15 text-tone-success-ink",
  },
];

export function AgamCreateMenu({
  cycles,
  onCycleCreated,
  onYearbookCreated,
}: {
  cycles: AgamCycle[];
  onCycleCreated?: (cycle: AgamCycle) => void;
  onYearbookCreated?: (created: AgamCycle[], year: number) => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [drawer, setDrawer] = useState<Action | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointer = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setMenuOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const years = cycleYears(cycles);
  const selection = defaultCycleSelection(cycles);

  return (
    <>
      <div ref={rootRef} className="relative">
        <button
          type="button"
          aria-label="יצירה חדשה"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((current) => !current)}
          className="flex h-12 w-12 items-center justify-center rounded-full bg-accent-orange text-white shadow-[0_12px_30px_-8px_rgba(251,146,60,0.7)] transition duration-200 hover:scale-105 hover:brightness-105 active:scale-95"
        >
          <Plus
            size={26}
            strokeWidth={2.6}
            className={`transition-transform duration-200 ${menuOpen ? "rotate-45" : ""}`}
          />
        </button>

        {menuOpen ? (
          <div
            role="menu"
            dir="rtl"
            className="absolute left-0 top-[calc(100%+0.6rem)] z-50 w-[17.5rem] overflow-hidden rounded-3xl bg-surface-1 p-1.5 shadow-pop dark:bg-[#181a22]"
          >
            {ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    setDrawer(item.id);
                  }}
                  className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-start transition hover:bg-surface-2/80"
                >
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${item.tone}`}>
                    <Icon size={19} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-extrabold text-text-primary">{item.title}</span>
                    <span className="block truncate text-xs font-medium text-text-muted">{item.hint}</span>
                  </span>
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      <CreateCandidateDrawer
        hideTrigger
        cycles={cycles}
        open={drawer === "candidate"}
        onOpenChange={(next) => setDrawer(next ? "candidate" : null)}
      />
      <CreateCycleDrawer
        open={drawer === "cycle"}
        onOpenChange={(next) => setDrawer(next ? "cycle" : null)}
        years={years}
        defaultCohortYear={selection.year != null ? String(selection.year) : ""}
        onCreated={(cycle) => onCycleCreated?.(cycle)}
      />
      <CreateYearbookDrawer
        open={drawer === "yearbook"}
        onOpenChange={(next) => setDrawer(next ? "yearbook" : null)}
        existingYears={years}
        onCreated={(created, year) => onYearbookCreated?.(created, year)}
      />
    </>
  );
}
