"use client";

import { BellRing, FolderKanban, Inbox, Megaphone, MessageSquareText, Newspaper, Send } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ApprovalPile } from "@/modules/dovrut/components/approval-pile";
import { CampaignBand, ListRow } from "@/modules/dovrut/components/campaign-band";
import { DovrutDashboardSearch } from "@/modules/dovrut/components/dovrut-dashboard-search";
import { EntityActions } from "@/modules/dovrut/components/entity-actions";
import { ProjectAccordion } from "@/modules/dovrut/components/project-accordion";
import {
  APPROVAL_ROLE_SHORT_LABELS,
  APPROVAL_TRAFFIC_STEPS,
  isRejected,
} from "@/modules/dovrut/lib/approval-traffic-light";
import { dovrutFetch } from "@/modules/dovrut/lib/dovrut-fetch";
import {
  isWaitingForApprover,
  isWaitingForBriefing,
  itemWorkStatus,
} from "@/modules/dovrut/lib/item-display";
import { useDovrutMutatedReload } from "@/modules/dovrut/lib/use-dovrut-reload";
import type { DovrutCampaign, DovrutConcept, DovrutProject } from "@/modules/dovrut/types";

export function DovrutDashboardPage() {
  const [campaigns, setCampaigns] = useState<DovrutCampaign[]>([]);
  const [projects, setProjects] = useState<DovrutProject[]>([]);
  const [concepts, setConcepts] = useState<DovrutConcept[]>([]);
  const [arrived, setArrived] = useState<DovrutConcept[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const [campaignsData, projectsData, conceptsData, draftsData] = await Promise.all([
        dovrutFetch<{ campaigns: DovrutCampaign[] }>("/api/dovrut/campaigns"),
        dovrutFetch<{ projects: DovrutProject[] }>("/api/dovrut/projects"),
        dovrutFetch<{ concepts: DovrutConcept[] }>("/api/dovrut/concepts?activeOnly=1"),
        dovrutFetch<{ concepts: DovrutConcept[] }>("/api/dovrut/concepts?scope=drafts"),
      ]);
      setCampaigns(campaignsData.campaigns.filter((row) => row.status === "active"));
      setProjects(projectsData.projects);
      setConcepts(conceptsData.concepts);
      setArrived(draftsData.concepts.filter((item) => item.intake_source));
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "טעינה נכשלה");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);
  useDovrutMutatedReload(load);

  const waiting = useMemo(() => concepts.filter(isWaitingForApprover), [concepts]);

  if (loading) {
    return <div className="p-6 text-sm text-text-muted">טוען את מסך הדוברות…</div>;
  }

  const shownProjectIds = new Set(projects.map((project) => project.id));
  const activeCampaignIds = new Set(campaigns.map((campaign) => campaign.id));
  const standalone = concepts.filter(
    (item) => !item.project_id || !shownProjectIds.has(item.project_id),
  );
  const withoutCampaign = projects.filter(
    (project) => !project.campaign_id || !activeCampaignIds.has(project.campaign_id),
  );
  const accordion = (project: DovrutProject) => (
    <ProjectAccordion
      key={project.id}
      title={project.name}
      subtitle={[project.status === "on_hold" ? "מושהה" : null, project.description]
        .filter(Boolean)
        .join(" · ")}
      href={`/dovrut/projects/${project.id}`}
      items={concepts.filter((item) => item.project_id === project.id)}
      actions={
        <EntityActions
          kind="project"
          id={project.id}
          name={project.name}
          campaignId={project.campaign_id}
          status={project.status}
        />
      }
    />
  );

  const tiles = [
    {
      label: "קמפיינים",
      value: campaigns.length,
      href: "/dovrut/campaigns",
      icon: Megaphone,
      tone: "bg-violet-100 text-violet-950 dark:bg-violet-950/60 dark:text-violet-100",
    },
    {
      label: "פרויקטים",
      value: projects.filter((project) => project.status === "active").length,
      href: "/dovrut/projects",
      icon: FolderKanban,
      tone: "bg-sky-100 text-sky-950 dark:bg-sky-950/60 dark:text-sky-100",
    },
    {
      label: "אייטמים",
      value: concepts.length,
      href: "/dovrut/items",
      icon: Newspaper,
      tone: "bg-teal-100 text-teal-950 dark:bg-teal-950/60 dark:text-teal-100",
    },
  ];

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-3 py-4 sm:px-6 sm:py-6">
      {error ? <p className="text-sm font-semibold text-rose-600">{error}</p> : null}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="flex min-w-0 flex-col gap-4">
          <h1 className="text-3xl font-black tracking-tight text-text-primary sm:text-4xl">דוברות</h1>
          <DovrutDashboardSearch />
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            {tiles.map(({ label, value, href, icon: Icon, tone }) => (
              <Link
                key={label}
                href={href}
                className={`group flex flex-col gap-2 rounded-3xl p-3 shadow-[var(--shadow-soft)] transition hover:-translate-y-0.5 hover:brightness-[0.97] sm:p-5 ${tone}`}
              >
                <Icon size={22} aria-hidden />
                <span className="text-3xl font-black leading-none tabular-nums sm:text-4xl">
                  {value}
                </span>
                <span className="text-sm font-bold">{label} פעילים</span>
              </Link>
            ))}
          </div>
        </div>
        <GapsPanel concepts={concepts} waiting={waiting} arrived={arrived} />
      </div>

      {campaigns.map((campaign) => {
        const own = projects.filter((project) => project.campaign_id === campaign.id);
        const ownIds = new Set(own.map((project) => project.id));
        return (
          <CampaignBand
            key={campaign.id}
            name={campaign.name}
            projectCount={own.length}
            itemCount={concepts.filter((item) => item.project_id && ownIds.has(item.project_id)).length}
            actions={<EntityActions kind="campaign" id={campaign.id} name={campaign.name} label="הקמפיין כולו:" />}
          >
            {own.map(accordion)}
            {own.length === 0 ? (
              <p className="py-3 text-sm text-text-secondary">אין פרויקטים פעילים בקמפיין</p>
            ) : null}
          </CampaignBand>
        );
      })}
      {withoutCampaign.length > 0 ? (
        <ListRow label="פרויקטים ללא קמפיין">{withoutCampaign.map(accordion)}</ListRow>
      ) : null}
      {standalone.length > 0 ? (
        <ListRow>
          <ProjectAccordion
            title={
              standalone.some((item) => item.project_name)
                ? "אייטמים ללא פרויקט פעיל"
                : "אייטמים ללא פרויקט"
            }
            items={standalone}
            showProject
          />
        </ListRow>
      ) : null}
    </div>
  );
}

function GapsPanel({
  concepts,
  waiting,
  arrived,
}: {
  concepts: DovrutConcept[];
  waiting: DovrutConcept[];
  /** Drafts that were sent in from outside, and nobody went over yet. */
  arrived: DovrutConcept[];
}) {
  // The spokesperson approves social items only, so the square appears when there are any.
  const steps = APPROVAL_TRAFFIC_STEPS.filter(
    (step) =>
      step !== "waiting_spokesperson_officer" ||
      waiting.some((item) => item.approval_status === step),
  );
  const next = [
    ...(arrived.length > 0
      ? [
          {
            label: "אייטמים שהגיעו מבחוץ",
            value: arrived.length,
            href:
              arrived.length === 1 ? `/dovrut/items/${arrived[0].id}` : "/dovrut/items?filter=drafts",
            icon: Inbox,
            tone: "bg-emerald-100 text-emerald-950 dark:bg-emerald-950/60 dark:text-emerald-100",
          },
        ]
      : []),
    {
      label: "לא תודרכו",
      value: concepts.filter(isWaitingForBriefing).length,
      href: "/dovrut/items?filter=briefing",
      icon: MessageSquareText,
      tone: "bg-sky-100 text-sky-950 dark:bg-sky-950/60 dark:text-sky-100",
    },
    {
      label: "ממתינים לפרסום",
      value: concepts.filter((item) => itemWorkStatus(item) === "waiting_publish").length,
      href: "/dovrut/items?filter=publish",
      icon: Send,
      tone: "bg-violet-100 text-violet-950 dark:bg-violet-950/60 dark:text-violet-100",
    },
  ];
  return (
    <aside aria-label="מה ממתין עכשיו" className="flex min-w-0 flex-col gap-3">
      <section className="dashboard-glass rounded-3xl p-4">
        <h2 className="flex items-center gap-2 text-base font-extrabold text-text-primary">
          <BellRing size={18} className="text-amber-600" aria-hidden />
          ממתינים לאישור
        </h2>
        <div
          className="mt-3 grid gap-2"
          style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}
        >
          {steps.map((step) => {
            const rows = waiting.filter((item) => item.approval_status === step);
            const rejected = rows.filter(isRejected).length;
            const unsent =
              rows.filter((item) => !item.approval_dispatch_sent_at).length - rejected;
            return (
              <Link
                key={step}
                href="/dovrut/approvals"
                className={`flex flex-col rounded-2xl px-1 py-3 text-center transition hover:ring-2 hover:ring-amber-500/40 ${
                  rows.length > 0 ? "bg-amber-500/12" : "bg-surface-2/60"
                }`}
              >
                <span className="block text-2xl font-black tabular-nums text-text-primary">
                  {rows.length}
                </span>
                <span className="block text-xs font-bold text-text-secondary">
                  {APPROVAL_ROLE_SHORT_LABELS[step]}
                </span>
                {unsent > 0 ? (
                  <span className="mt-1 block text-[11px] font-bold text-text-secondary">
                    {unsent} טרם נשלחו
                  </span>
                ) : null}
                {rejected > 0 ? (
                  <span className="mt-1 block text-[11px] font-bold text-rose-700 dark:text-rose-300">
                    {rejected} נדחו
                  </span>
                ) : null}
                {/* At the bottom of every square, also when the text above has fewer lines. */}
                <span className="mt-auto block pt-2">
                  <ApprovalPile count={rows.length} />
                </span>
              </Link>
            );
          })}
        </div>
      </section>
      {next.map(({ label, value, href, icon: Icon, tone }) => (
        <Link
          key={label}
          href={href}
          className={`flex items-center gap-3 rounded-3xl px-5 py-4 shadow-[var(--shadow-soft)] transition hover:brightness-[0.97] ${tone}`}
        >
          <Icon size={20} aria-hidden className="shrink-0" />
          <span className="flex-1 text-base font-extrabold">{label}</span>
          <span className="text-3xl font-black leading-none tabular-nums">{value}</span>
        </Link>
      ))}
    </aside>
  );
}
