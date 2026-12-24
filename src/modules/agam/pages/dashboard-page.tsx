"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ListChecks } from "lucide-react";
import { toast } from "sonner";
import { agamFetch } from "@/modules/agam/lib/agam-fetch";
import { AgamCreateMenu } from "@/modules/agam/components/create-menu";
import { CreateAgamTaskDrawer } from "@/modules/agam/components/create-task-drawer";
import { CohortSpotlight } from "@/modules/agam/components/cohort-spotlight";
import { AgamTimelineStrip } from "@/modules/agam/components/timeline-strip";
import { AgamTaskRow } from "@/modules/agam/components/task-row";
import { canAdmin, canEvaluate, canRamad } from "@/modules/agam/lib/permissions";
import { Card, EmptyState, LoadingState, PageHeader, PageShell, SectionHeader, buttonClass } from "@/components/ds";
import type { AgamCandidate, AgamCycle, AgamLinkedTask, AgamOrgSettings, AgamTimelineEventItem } from "@/modules/agam/types";
import type { ModuleRole } from "@/shared/modules/types";

export function AgamDashboardPage({
  initialCandidates = [],
  initialSettings = null,
  initialRole = null,
  initialTimelineEvents = [],
  initialTimelineCycle = null,
  initialGeneralTasks = [],
  initialCycles = [],
  initialCurrentUserId = "",
  initialTrashCount = null,
}: {
  initialCandidates?: AgamCandidate[];
  initialSettings?: AgamOrgSettings | null;
  initialRole?: ModuleRole | null;
  initialTimelineEvents?: AgamTimelineEventItem[];
  initialTimelineCycle?: AgamCycle | null;
  initialGeneralTasks?: AgamLinkedTask[];
  initialCycles?: AgamCycle[];
  initialCurrentUserId?: string;
  /** Yearbooks in the recycle bin, read by the server (null → the bar fetches it). */
  initialTrashCount?: number | null;
}) {
  const router = useRouter();
  const hasSSR = Boolean(initialRole);
  const [candidates, setCandidates] = useState<AgamCandidate[]>(initialCandidates);
  const [settings, setSettings] = useState<AgamOrgSettings | null>(initialSettings);
  const [role, setRole] = useState<ModuleRole | null>(initialRole);
  const [timelineEvents, setTimelineEvents] = useState<AgamTimelineEventItem[]>(initialTimelineEvents);
  const [timelineCycle, setTimelineCycle] = useState<AgamCycle | null>(initialTimelineCycle);
  const [generalTasks, setGeneralTasks] = useState<AgamLinkedTask[]>(initialGeneralTasks);
  const [cycles, setCycles] = useState<AgamCycle[]>(initialCycles);
  const [currentUserId, setCurrentUserId] = useState(initialCurrentUserId);
  const [loaded, setLoaded] = useState(hasSSR);

  const refreshCyclesAndCandidates = useCallback(() => {
    void Promise.all([
      agamFetch<{ cycles: AgamCycle[] }>("/api/agam/cycles"),
      agamFetch<{ candidates: AgamCandidate[] }>("/api/agam/candidates"),
    ])
      .then(([cyclesData, candidatesData]) => {
        setCycles(cyclesData.cycles ?? []);
        setCandidates(candidatesData.candidates ?? []);
      })
      .catch(() => toast.error("רענון הנתונים נכשל"));
  }, []);

  const refreshTasks = () => {
    void agamFetch<{ tasks: AgamLinkedTask[] }>("/api/agam/tasks?general=1")
      .then((data) => setGeneralTasks(data.tasks ?? []))
      .catch(() => toast.error("טעינת המשימות נכשלה"));
  };

  const loadTimeline = useCallback(async (cycleId?: string | null) => {
    const query = cycleId ? `?cycleId=${encodeURIComponent(cycleId)}` : "";
    const timelineData = await agamFetch<{
      events: AgamTimelineEventItem[];
      cycle: AgamCycle | null;
      cycles?: AgamCycle[];
    }>(`/api/agam/timeline${query}`);
    setTimelineEvents(timelineData.events ?? []);
    setTimelineCycle(timelineData.cycle ?? null);
    if (timelineData.cycles) setCycles(timelineData.cycles);
  }, []);

  useEffect(() => {
    if (hasSSR) return;
    void Promise.all([
      agamFetch<{ candidates: AgamCandidate[]; role: ModuleRole; currentUserId: string }>("/api/agam/candidates"),
      agamFetch<{ settings: AgamOrgSettings | null }>("/api/agam/settings"),
      agamFetch<{
        events: AgamTimelineEventItem[];
        cycle: AgamCycle | null;
        cycles: AgamCycle[];
      }>("/api/agam/timeline"),
      agamFetch<{ tasks: AgamLinkedTask[] }>("/api/agam/tasks?general=1"),
      agamFetch<{ cycles: AgamCycle[] }>("/api/agam/cycles"),
    ])
      .then(([candidatesData, settingsData, timelineData, tasksData, cyclesData]) => {
        setCandidates(candidatesData.candidates);
        setRole(candidatesData.role);
        setSettings(settingsData.settings);
        setTimelineEvents(timelineData.events ?? []);
        setTimelineCycle(timelineData.cycle ?? null);
        setGeneralTasks(tasksData.tasks ?? []);
        setCycles(cyclesData.cycles?.length ? cyclesData.cycles : timelineData.cycles ?? []);
        setCurrentUserId(candidatesData.currentUserId ?? "");
      })
      .catch(() => toast.error("טעינת המועמדים נכשלה"))
      .finally(() => setLoaded(true));
  }, [hasSSR]);

  if (!loaded) {
    return <LoadingState />;
  }

  return (
    <PageShell>
      <PageHeader
        kicker="הרבנות הצבאית · מיון לקורס קציני דת"
        title={settings?.unit_name ?? "קצינים"}
        media={
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={settings?.logo_url || "/logo-mador-omtz.png"}
            alt=""
            className="h-12 w-12 shrink-0 rounded-card bg-surface-1 object-contain p-1.5 shadow-card"
          />
        }
        actions={canEvaluate(role) ? (
          <AgamCreateMenu
            cycles={cycles}
            onCycleCreated={(cycle) => {
              setCycles((current) => [{ ...cycle, candidate_count: cycle.candidate_count ?? 0 }, ...current]);
              router.replace(`/agam?cycle=${cycle.id}`, { scroll: false });
            }}
            onYearbookCreated={(created) => {
              if (created.length === 0) return;
              setCycles((current) => {
                const byId = new Map(current.map((cycle) => [cycle.id, cycle]));
                for (const cycle of created) byId.set(cycle.id, { ...cycle, candidate_count: cycle.candidate_count ?? 0 });
                return [...byId.values()];
              });
              router.replace(`/agam?cycle=${created[0].id}`, { scroll: false });
            }}
          />
        ) : null}
      />

      <div className="grid items-start gap-4 sm:gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_24rem] 2xl:grid-cols-[minmax(0,1fr)_28rem]">
        <div className="flex min-w-0 flex-col gap-4 sm:gap-5">
          <CohortSpotlight
            cycles={cycles}
            candidates={candidates}
            canCreate={canEvaluate(role)}
            canDelete={canAdmin(role)}
            initialTrashCount={initialTrashCount}
            onCyclesChanged={refreshCyclesAndCandidates}
            onCycleCreated={(cycle) => {
              setCycles((current) => [cycle, ...current]);
              void loadTimeline(cycle.id).catch(() => undefined);
            }}
            onCyclesEnsured={(created) => {
              setCycles((current) => {
                const byId = new Map(current.map((cycle) => [cycle.id, cycle]));
                for (const cycle of created) byId.set(cycle.id, cycle);
                return [...byId.values()];
              });
            }}
            onActiveCycleChange={(cycle) => {
              if (!cycle) return;
              if (timelineCycle?.id === cycle.id) return;
              void loadTimeline(cycle.id).catch(() => toast.error("טעינת לוח הזמנים נכשלה"));
            }}
          />
          <GeneralTasksCard
            tasks={generalTasks}
            currentUserId={currentUserId}
            canEdit={canEvaluate(role)}
            canAdmin={canRamad(role)}
            onChanged={refreshTasks}
          />
        </div>

        {/* Taller than the screen: scrolls with the page to its end, then stays in view. */}
        <aside className="flex flex-col gap-4 sm:gap-5 lg:sticky lg:bottom-4 lg:min-h-[calc(100dvh-6rem)] lg:self-end">
          <AgamTimelineStrip
            events={timelineEvents}
            cycle={timelineCycle}
            cycles={cycles}
            canManage={canEvaluate(role)}
            onEventsChange={setTimelineEvents}
            onCycleChange={(cycleId) => {
              void loadTimeline(cycleId).catch(() => toast.error("טעינת לוח הזמנים נכשלה"));
            }}
          />
        </aside>
      </div>
    </PageShell>
  );
}

function GeneralTasksCard({
  tasks,
  currentUserId,
  canEdit,
  canAdmin,
  onChanged,
}: {
  tasks: AgamLinkedTask[];
  currentUserId: string;
  canEdit: boolean;
  canAdmin: boolean;
  onChanged: () => void;
}) {
  const [open, setOpen] = useState(true);
  const openTasks = tasks.filter((task) => task.status !== "completed");
  const done = tasks.filter((task) => task.status === "completed");
  const visible = [...openTasks, ...done].slice(0, 6);
  return (
    <Card as="article" padding="none">
      <SectionHeader
        icon={ListChecks}
        tone="accent"
        title="משימות"
        meta={`${openTasks.length} פתוחות`}
        open={open}
        onToggle={() => setOpen((current) => !current)}
        action={
          canEdit ? (
            <CreateAgamTaskDrawer
              requireCycle
              onCreated={onChanged}
              triggerLabel="משימה"
              triggerClassName={buttonClass({ variant: "ghost", size: "sm" })}
            />
          ) : null
        }
      />
      {open ? (
        visible.length === 0 ? (
          <EmptyState compact title="אין משימות עדיין." />
        ) : (
          <ul className="space-y-1.5 p-3 sm:p-4">
            {visible.map((task) => (
              <AgamTaskRow
                key={task.id}
                task={task}
                currentUserId={currentUserId}
                canAdmin={canAdmin}
                onSaved={onChanged}
              />
            ))}
          </ul>
        )
      ) : null}
    </Card>
  );
}
