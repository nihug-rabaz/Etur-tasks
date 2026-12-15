"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  BookMarked,
  CalendarPlus,
  ClipboardPen,
  FolderPlus,
  Inbox,
  ListPlus,
  Megaphone,
  Newspaper,
  Plus,
  UserPlus,
  X,
  type LucideIcon,
} from "lucide-react";
import type { AgamCycle } from "@/modules/agam/types";

/*
 * One create pattern (docs/ux-logic-gaps.md §2): a single "+ חדש" at the end of the module header,
 * and on phones one floating button in the same corner. Both open the list of what this module creates,
 * always worded "X חדש". Behind each item sits the module's existing drawer or form, unchanged.
 */

const CreateTaskDrawer = dynamic(() => import("@/components/create-task-drawer").then((m) => m.CreateTaskDrawer), { ssr: false });
const CreateProjectDrawer = dynamic(() => import("@/components/create-project-drawer").then((m) => m.CreateProjectDrawer), { ssr: false });
const CreateCampaignDrawer = dynamic(() => import("@/modules/dovrut/components/create-campaign-drawer").then((m) => m.CreateCampaignDrawer), { ssr: false });
const DovrutProjectDrawer = dynamic(() => import("@/modules/dovrut/components/create-project-drawer").then((m) => m.CreateProjectDrawer), { ssr: false });
const CreateItemDrawer = dynamic(() => import("@/modules/dovrut/components/create-item-drawer").then((m) => m.CreateItemDrawer), { ssr: false });
const CreateCandidateDrawer = dynamic(() => import("@/modules/agam/components/create-drawers").then((m) => m.CreateCandidateDrawer), { ssr: false });
const CreateCycleDrawer = dynamic(() => import("@/modules/agam/components/create-cycle-drawer").then((m) => m.CreateCycleDrawer), { ssr: false });
const CreateYearbookDrawer = dynamic(() => import("@/modules/agam/components/create-cycle-drawer").then((m) => m.CreateYearbookDrawer), { ssr: false });

type CreateAction = {
  id: string;
  label: string;
  hint: string;
  icon: LucideIcon;
  href?: string;
};

export const CREATE_ACTIONS: Record<string, CreateAction[]> = {
  tasks: [
    { id: "task", label: "משימה חדשה", hint: "משימה בפרויקט או בתחום", icon: ListPlus },
    { id: "project", label: "פרויקט חדש", hint: "קבוצת משימות תחת תת-נושא", icon: FolderPlus },
  ],
  dovrut: [
    { id: "campaign", label: "קמפיין חדש", hint: "מסגרת לפרויקטים ולאייטמים", icon: Megaphone },
    { id: "dovrut-project", label: "פרויקט חדש", hint: "פרויקט תחת קמפיין", icon: FolderPlus },
    { id: "item", label: "אייטם חדש", hint: "כתבה או פוסט לציר האישורים", icon: Newspaper },
    { id: "dovrut-task", label: "משימה חדשה", hint: "משימה של צוות הדוברות", icon: ListPlus },
  ],
  agam: [
    { id: "candidate", label: "מועמד חדש", hint: "פתיחת תיק במחזור קיים", icon: UserPlus },
    { id: "cycle", label: "מחזור חדש", hint: "מחזור מיון בשנתון", icon: CalendarPlus },
    { id: "yearbook", label: "שנתון חדש", hint: "שנה עם ארבעה מחזורים", icon: BookMarked },
  ],
  malshabim: [
    { id: "inquiry", label: "פנייה חדשה", hint: "רישום לרשימת המחכים לראיון", icon: Inbox, href: "/malshabim/waitlist?new=1" },
    { id: "interview", label: "ראיון חדש", hint: "פתיחת תיק ראיון", icon: ClipboardPen, href: "/malshabim/interview" },
  ],
  nagadim: [
    { id: "nagad", label: "נגד חדש", hint: "מועמד לאיתור פעיל", icon: UserPlus, href: "/nagadim/active#new" },
    { id: "position", label: "תקן חדש", hint: "תקן לשיבוץ", icon: BookMarked, href: "/nagadim/positions#new" },
  ],
};

function cycleYearsOf(cycles: AgamCycle[]): number[] {
  const years = new Set<number>();
  for (const cycle of cycles) if (cycle.cohort_year != null) years.add(cycle.cohort_year);
  return [...years].sort((a, b) => b - a);
}

export function CreateMenu({ moduleId }: { moduleId: string }) {
  const router = useRouter();
  const actions = CREATE_ACTIONS[moduleId] ?? [];
  const [open, setOpen] = useState(false);
  const [drawer, setDrawer] = useState<string | null>(null);
  const [cycles, setCycles] = useState<AgamCycle[] | null>(null);
  const [mounted, setMounted] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (rootRef.current?.contains(target) || sheetRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // The officers drawers need the cycles list; load it the first time the menu opens there.
  useEffect(() => {
    if (!open || moduleId !== "agam" || cycles) return;
    void fetch("/api/agam/cycles")
      .then((response) => (response.ok ? response.json() : { cycles: [] }))
      .then((data: { cycles?: AgamCycle[] }) => setCycles(data.cycles ?? []))
      .catch(() => setCycles([]));
  }, [open, moduleId, cycles]);

  if (actions.length === 0) return null;

  const choose = (action: CreateAction) => {
    setOpen(false);
    if (action.href) {
      router.push(action.href);
      return;
    }
    setDrawer(action.id);
  };

  const list = (
    <ul role="menu" aria-label="מה ליצור" className="flex flex-col gap-0.5">
      {actions.map((action) => {
        const Icon = action.icon;
        const body = (
          <>
            <span className="vs-create-icon inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-control">
              <Icon size={18} strokeWidth={2.1} />
            </span>
            <span className="min-w-0 flex-1 text-start">
              <span className="block text-sm font-bold text-text-primary">{action.label}</span>
              <span className="block truncate text-xs text-text-muted">{action.hint}</span>
            </span>
          </>
        );
        return (
          <li key={action.id} role="none">
            {action.href ? (
              <Link role="menuitem" href={action.href} onClick={() => setOpen(false)} className="vs-create-item ds-focus">
                {body}
              </Link>
            ) : (
              <button role="menuitem" type="button" onClick={() => choose(action)} className="vs-create-item ds-focus">
                {body}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );

  const close = (next: boolean) => {
    if (!next) setDrawer(null);
  };
  const years = cycles ? cycleYearsOf(cycles) : [];

  return (
    <>
      <div ref={rootRef} className="relative hidden md:block">
        <button
          type="button"
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
          className="vs-create-button ds-focus"
        >
          <Plus size={17} strokeWidth={2.6} className={`transition-transform duration-200 ${open ? "rotate-45" : ""}`} />
          חדש
        </button>
        {open ? (
          <div className="vs-popover absolute end-0 top-[calc(100%+0.5rem)] z-50 w-72 p-1.5">{list}</div>
        ) : null}
      </div>

      {mounted
        ? createPortal(
            <>
              <button
                type="button"
                aria-label="חדש"
                aria-haspopup="menu"
                aria-expanded={open}
                onClick={() => setOpen((value) => !value)}
                className="vs-fab ds-focus inline-flex md:hidden"
              >
                <Plus size={24} strokeWidth={2.5} className={`transition-transform duration-200 ${open ? "rotate-45" : ""}`} />
              </button>
              {open ? (
                <div className="fixed inset-0 z-[200] md:hidden" dir="rtl">
                  <div className="vs-scrim absolute inset-0" aria-hidden />
                  <div ref={sheetRef} className="vs-sheet absolute inset-x-0 bottom-0 px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2">
                    <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-text-muted/30" aria-hidden />
                    <div className="mb-1 flex items-center justify-between px-2">
                      <p className="text-base font-extrabold text-text-primary">חדש</p>
                      <button type="button" onClick={() => setOpen(false)} aria-label="סגירה" className="vs-icon-button ds-focus inline-flex">
                        <X size={18} />
                      </button>
                    </div>
                    {list}
                  </div>
                </div>
              ) : null}
            </>,
            document.body,
          )
        : null}

      {drawer === "task" ? <CreateTaskDrawer hideTrigger variant="tasks" open onOpenChange={close} /> : null}
      {drawer === "project" ? <CreateProjectDrawer hideTrigger open onOpenChange={close} /> : null}
      {drawer === "campaign" ? <CreateCampaignDrawer hideTrigger open onOpenChange={close} /> : null}
      {drawer === "dovrut-project" ? <DovrutProjectDrawer hideTrigger open onOpenChange={close} /> : null}
      {drawer === "item" ? <CreateItemDrawer hideTrigger open onOpenChange={close} /> : null}
      {drawer === "dovrut-task" ? (
        <CreateTaskDrawer hideTrigger variant="dovrut" triggerLabel="משימה חדשה" open onOpenChange={close} />
      ) : null}
      {drawer === "candidate" ? <CreateCandidateDrawer hideTrigger cycles={cycles ?? []} open onOpenChange={close} /> : null}
      {drawer === "cycle" ? (
        <CreateCycleDrawer
          open
          onOpenChange={close}
          years={years}
          defaultCohortYear={years[0] != null ? String(years[0]) : ""}
          onCreated={(cycle) => router.push(`/agam?cycle=${cycle.id}`)}
        />
      ) : null}
      {drawer === "yearbook" ? (
        <CreateYearbookDrawer
          open
          onOpenChange={close}
          existingYears={years}
          onCreated={(created) => {
            if (created[0]) router.push(`/agam?cycle=${created[0].id}`);
            router.refresh();
          }}
        />
      ) : null}
    </>
  );
}
