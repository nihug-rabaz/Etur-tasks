"use client";

import { ClipboardList, FolderKanban, Link2, Megaphone, Newspaper, Plus } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { CreateTaskDrawer } from "@/components/create-task-drawer";
import { Drawer } from "@/components/ui/drawer";
import { CreateCampaignDrawer } from "@/modules/dovrut/components/create-campaign-drawer";
import { CreateItemDrawer } from "@/modules/dovrut/components/create-item-drawer";
import { CreateProjectDrawer } from "@/modules/dovrut/components/create-project-drawer";
import { InquirySubjectForm } from "@/modules/dovrut/components/forms/inquiry-subject-form";
import { ItemFormLinksDrawer } from "@/modules/dovrut/components/item-form-links-drawer";
import { TONES } from "@/modules/dovrut/lib/ui";

type StackAction = "campaign" | "project" | "item" | "task" | "subject" | "form";

const SUBJECTS_PATH = "/dovrut/inquiry-subjects";

const ACTIONS = [
  { id: "task", label: "משימה", hint: "נכנסת גם לאפליקציית המשימות", icon: ClipboardList, tone: TONES.amber },
  { id: "item", label: "אייטם", hint: "כתבה, ראיון או פוסט", icon: Newspaper, tone: TONES.emerald },
  { id: "form", label: "טופס לאייטם מבחוץ", hint: "קישור לדו״צ, שממלאת אייטם בעצמה", icon: Link2, tone: TONES.sky },
  { id: "project", label: "פרויקט", hint: "אוסף של אייטמים", icon: FolderKanban, tone: TONES.teal },
  { id: "campaign", label: "קמפיין", hint: "אוסף של פרויקטים", icon: Megaphone, tone: TONES.violet },
] as const satisfies ReadonlyArray<{ id: StackAction; [key: string]: unknown }>;

const ID = "[0-9a-f]{8}-[0-9a-f-]{27}";

/** A task created from the screen of an item / project / campaign is linked to it. */
function contextFromPath(pathname: string) {
  const idIn = (section: string) =>
    pathname.match(new RegExp(`^/dovrut/${section}/(${ID})(?:/|$)`, "i"))?.[1];
  return {
    conceptId: idIn("items"),
    projectId: idIn("projects"),
    campaignId: idIn("campaigns"),
  };
}

export function DovrutCreateFabStack({
  showEntityCreates = true,
}: {
  showEntityCreates?: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  // On a screen with one kind of thing to add, the plus adds it directly, without the menu.
  const direct: { action: StackAction; label: string } | null = pathname.startsWith(SUBJECTS_PATH)
    ? { action: "subject", label: "גורם חדש" }
    : showEntityCreates
      ? null
      : { action: "task", label: "משימה חדשה" };
  const [open, setOpen] = useState(false);
  const [drawer, setDrawer] = useState<StackAction | null>(null);
  const clusterRef = useRef<HTMLDivElement | null>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!clusterRef.current?.contains(event.target as Node | null)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const drawerProps = (action: StackAction) => ({
    hideTrigger: true,
    open: drawer === action,
    onOpenChange: (next: boolean) => setDrawer(next ? action : null),
  });

  return (
    <>
      <div
        ref={clusterRef}
        dir="rtl"
        className={`fixed bottom-[max(5.25rem,calc(env(safe-area-inset-bottom)+3.75rem))] right-3 print:hidden sm:bottom-24 sm:right-5 ${open ? "z-[97]" : "z-[60]"}`}
      >
        {open ? (
          <div
            id={menuId}
            className="absolute bottom-full right-0 mb-3 w-64 overflow-hidden rounded-3xl bg-surface-1 p-2 shadow-2xl ring-1 ring-black/5 dark:ring-white/10"
          >
            <p className="px-3 pb-1 pt-2 text-xs font-bold text-text-secondary">יצירה חדשה</p>
            {ACTIONS.map(({ id, label, hint, icon: Icon, tone }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setOpen(false);
                  setDrawer(id);
                }}
                className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-start transition hover:bg-surface-2 focus-visible:bg-surface-2"
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${tone}`}
                >
                  <Icon size={17} aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-extrabold text-text-primary">{label}</span>
                  <span className="block text-xs text-text-secondary">{hint}</span>
                </span>
              </button>
            ))}
          </div>
        ) : null}
        <button
          type="button"
          aria-label={direct ? direct.label : "יצירה חדשה"}
          aria-expanded={direct ? undefined : open}
          aria-controls={open ? menuId : undefined}
          onClick={() => (direct ? setDrawer(direct.action) : setOpen((value) => !value))}
          className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#6b5bb5] text-white shadow-[0_8px_20px_-8px_rgba(70,58,134,0.6)] transition hover:bg-[#5d4ea3] active:scale-95"
        >
          <Plus
            size={28}
            strokeWidth={2.4}
            aria-hidden
            className={`transition-transform duration-200 ${open ? "rotate-45" : ""}`}
          />
        </button>
      </div>
      <CreateCampaignDrawer {...drawerProps("campaign")} />
      <CreateProjectDrawer {...drawerProps("project")} />
      <CreateItemDrawer {...drawerProps("item")} />
      <CreateTaskDrawer
        {...drawerProps("task")}
        variant="dovrut"
        dovrutContext={contextFromPath(pathname)}
      />
      <ItemFormLinksDrawer open={drawer === "form"} onClose={() => setDrawer(null)} />
      <Drawer open={drawer === "subject"} onClose={() => setDrawer(null)} title="גורם חדש">
        <InquirySubjectForm
          submitLabel="צור כרטיס"
          onSaved={() => {
            setDrawer(null);
            if (pathname !== SUBJECTS_PATH) router.push(SUBJECTS_PATH);
          }}
        />
      </Drawer>
    </>
  );
}
