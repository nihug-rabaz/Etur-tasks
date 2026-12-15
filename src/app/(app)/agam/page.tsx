import { redirect } from "next/navigation";
import { AgamDashboardPage } from "@/modules/agam/pages/dashboard-page";
import { localTodayKey, resolveTimelineCycle } from "@/modules/agam/lib/cycle-timeline";
import { buildCycleTimelineEvents } from "@/modules/agam/lib/cycle-schedule";
import { AgamAccessService } from "@/modules/agam/services/access.service";
import { AgamCandidateService } from "@/modules/agam/services/candidate.service";
import { AgamCycleService } from "@/modules/agam/services/cycle.service";
import { AgamOrgSettingsService } from "@/modules/agam/services/org-settings.service";
import { AgamTaskLinkService } from "@/modules/agam/services/task-link.service";
import { AgamTimelineEventService } from "@/modules/agam/services/timeline-event.service";

export default async function Page() {
  const access = await new AgamAccessService().requireAgamAccess();
  if ("error" in access) {
    redirect(access.status === 401 ? "/login" : "/");
  }
  const accessService = new AgamAccessService();
  if (accessService.canScreen(access.role)) {
    redirect("/agam/evaluate");
  }

  const [candidates, settings, generalTasks, cycles, trashedYears] = await Promise.all([
    new AgamCandidateService().list(false),
    new AgamOrgSettingsService().getSingleton(),
    new AgamTaskLinkService().list({ includeGeneral: true }),
    new AgamCycleService().list(false),
    // Recycle-bin count for the yearbook bar — administrators only, like GET /api/agam/cycles/trash.
    accessService.canAdmin(access.role)
      ? new AgamCycleService().listTrashedYears().catch(() => null)
      : Promise.resolve(null),
  ]);

  const timelineCycle = resolveTimelineCycle(cycles, localTodayKey());
  const extraEvents = timelineCycle ? await new AgamTimelineEventService().listForCycle(timelineCycle.id) : [];
  const timelineEvents = buildCycleTimelineEvents(timelineCycle, extraEvents);

  return (
    <AgamDashboardPage
      initialCandidates={candidates}
      initialSettings={settings}
      initialRole={access.role}
      initialTimelineEvents={timelineEvents}
      initialTimelineCycle={timelineCycle}
      initialGeneralTasks={generalTasks}
      initialCycles={cycles}
      initialCurrentUserId={access.profile.id}
      initialTrashCount={trashedYears ? trashedYears.length : null}
    />
  );
}
