"use client";

import { BellRing, ClipboardCheck, FolderKanban, Megaphone, Newspaper } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { DovrutDashboardSearch } from "@/modules/dovrut/components/dovrut-dashboard-search";
import { ProjectAccordion } from "@/modules/dovrut/components/project-accordion";
import {
  APPROVAL_ROLE_SHORT_LABELS,
  APPROVAL_TRAFFIC_STEPS,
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const [campaignsData, projectsData, conceptsData] = await Promise.all([
        dovrutFetch<{ campaigns: DovrutCampaign[] }>("/api/dovrut/campaigns"),
        dovrutFetch<{ projects: DovrutProject[] }>("/api/dovrut/projects"),
        dovrutFetch<{ concepts: DovrutConcept[] }>("/api/dovrut/concepts?activeOnly=1"),
      ]);
      setCampaigns(campaignsData.campaigns.filter((row) => row.status === "active"));
      setProjects(projectsData.projects.filter((row) => row.status === "active" && !row.deleted_at));
      setConcepts(conceptsData.concepts);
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

  const activeProjectIds = new Set(projects.map((project) => project.id));
  const activeCampaignIds = new Set(campaigns.map((campaign) => campaign.id));
  const standalone = concepts.filter(
    (item) => !item.project_id || !activeProjectIds.has(item.project_id),
  );
  const projectGroups = [
    ...campaigns.map((campaign) => ({
      id: campaign.id,
      title: `קמפיין: ${campaign.name}`,
      projects: projects.filter((project) => project.campaign_id === campaign.id),
    })),
    {
      id: "none",
      title: campaigns.length > 0 ? "פרויקטים בלי קמפיין" : "פרויקטים פעילים",
      projects: projects.filter(
        (project) => !project.campaign_id || !activeCampaignIds.has(project.campaign_id),
      ),
    },
  ].filter((group) => group.projects.length > 0 || group.id !== "none");

  const tiles = [
    {
      label: "קמפיינים",
      value: campaigns.length,
      href: "/dovrut/campaigns",
      icon: Megaphone,
      tone: "bg-violet-600",
    },
    {
      label: "פרויקטים",
      value: projects.length,
      href: "/dovrut/projects",
      icon: FolderKanban,
      tone: "bg-cyan-700",
    },
    {
      label: "אייטמים",
      value: concepts.length,
      href: "/dovrut/items",
      icon: Newspaper,
      tone: "bg-emerald-700",
    },
  ];

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-3 py-4 sm:px-6 sm:py-6">
      {error ? <p className="text-sm font-semibold text-rose-600">{error}</p> : null}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex min-w-0 flex-col gap-4">
          <h1 className="text-3xl font-black tracking-tight text-text-primary sm:text-4xl">דוברות</h1>
          <DovrutDashboardSearch />
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            {tiles.map(({ label, value, href, icon: Icon, tone }) => (
              <Link
                key={label}
                href={href}
                className={`group flex flex-col gap-2 rounded-3xl p-3 text-white shadow-[var(--shadow-soft)] transition hover:-translate-y-0.5 hover:brightness-110 sm:p-5 ${tone}`}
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
        <GapsPanel concepts={concepts} waiting={waiting} />
      </div>

      {projectGroups.map((group) => (
        <section key={group.id} className="space-y-3">
          <h2 className="text-lg font-extrabold text-text-primary">{group.title}</h2>
          {group.projects.map((project, index) => (
            <ProjectAccordion
              key={project.id}
              index={index}
              title={project.name}
              subtitle={project.description}
              href={`/dovrut/projects/${project.id}`}
              items={concepts.filter((item) => item.project_id === project.id)}
            />
          ))}
          {group.projects.length === 0 ? (
            <p className="text-sm text-text-muted">אין פרויקטים פעילים בקמפיין</p>
          ) : null}
        </section>
      ))}
      {standalone.length > 0 ? (
        <ProjectAccordion index={3} title="אייטמים בלי פרויקט פעיל" items={standalone} />
      ) : null}
    </div>
  );
}

function GapsPanel({ concepts, waiting }: { concepts: DovrutConcept[]; waiting: DovrutConcept[] }) {
  const unbriefed = concepts.filter(isWaitingForBriefing).length;
  const unpublished = concepts.filter((item) => itemWorkStatus(item) === "waiting_publish").length;
  return (
    <aside aria-label="מה ממתין עכשיו" className="dashboard-glass space-y-4 rounded-3xl p-4 sm:p-5">
      <div>
        <h2 className="flex items-center gap-2 text-base font-extrabold text-text-primary">
          <BellRing size={18} className="text-amber-600" aria-hidden />
          ממתינים לאישור
        </h2>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {APPROVAL_TRAFFIC_STEPS.map((step) => {
            const rows = waiting.filter((item) => item.approval_status === step);
            const unsent = rows.filter((item) => !item.approval_dispatch_sent_at).length;
            return (
              <Link
                key={step}
                href="/dovrut/approvals"
                className={`rounded-2xl px-2 py-3 text-center transition hover:ring-2 hover:ring-amber-500/40 ${
                  rows.length > 0 ? "bg-amber-500/15" : "bg-surface-2/60"
                }`}
              >
                <span className="block text-2xl font-black tabular-nums text-text-primary">
                  {rows.length}
                </span>
                <span className="block text-xs font-bold text-text-secondary">
                  {APPROVAL_ROLE_SHORT_LABELS[step]}
                </span>
                {unsent > 0 ? (
                  <span className="mt-1 block text-[11px] font-bold text-rose-700 dark:text-rose-300">
                    {unsent} טרם נשלחו
                  </span>
                ) : null}
              </Link>
            );
          })}
        </div>
      </div>
      <div>
        <h2 className="flex items-center gap-2 text-base font-extrabold text-text-primary">
          <ClipboardCheck size={18} className="text-sky-700 dark:text-sky-300" aria-hidden />
          אחרי האישור
        </h2>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {[
            { label: "אושרו ועוד לא תודרכו", value: unbriefed, href: "/dovrut/items?filter=briefing" },
            { label: "ממתינים לפרסום", value: unpublished, href: "/dovrut/items?filter=publish" },
          ].map((row) => (
            <Link
              key={row.label}
              href={row.href}
              className={`rounded-2xl px-2 py-3 text-center transition hover:ring-2 hover:ring-sky-500/40 ${
                row.value > 0 ? "bg-sky-500/15" : "bg-surface-2/60"
              }`}
            >
              <span className="block text-2xl font-black tabular-nums text-text-primary">
                {row.value}
              </span>
              <span className="block text-xs font-bold text-text-secondary">{row.label}</span>
            </Link>
          ))}
        </div>
      </div>
    </aside>
  );
}
