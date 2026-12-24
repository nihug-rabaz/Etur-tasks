"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { EntityActions } from "@/modules/dovrut/components/entity-actions";
import { SocialKindBadge } from "@/modules/dovrut/components/item-card";
import { dovrutFetch, emitDovrutMutated } from "@/modules/dovrut/lib/dovrut-fetch";
import { searchKey } from "@/modules/dovrut/lib/text";
import { fieldClass, pillActiveClass, pillIdleClass } from "@/modules/dovrut/lib/ui";
import { useDovrutMutatedReload } from "@/modules/dovrut/lib/use-dovrut-reload";
import { useDovrutPermissions } from "@/modules/dovrut/lib/use-dovrut-permissions";
import type { DovrutCampaign, DovrutConcept, DovrutProject } from "@/modules/dovrut/types";

const TABS = [
  { id: "items", label: "אייטמים" },
  { id: "projects", label: "פרויקטים" },
  { id: "campaigns", label: "קמפיינים" },
] as const;

const formatDate = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString("he-IL") : "";

export function DovrutArchivePage() {
  const { canEdit } = useDovrutPermissions();
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("items");
  const [items, setItems] = useState<DovrutConcept[]>([]);
  const [projects, setProjects] = useState<DovrutProject[]>([]);
  const [campaigns, setCampaigns] = useState<DovrutCampaign[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const [itemsData, projectsData, campaignsData] = await Promise.all([
        dovrutFetch<{ concepts: DovrutConcept[] }>("/api/dovrut/concepts?scope=archived"),
        dovrutFetch<{ projects: DovrutProject[] }>("/api/dovrut/projects?scope=archived"),
        dovrutFetch<{ campaigns: DovrutCampaign[] }>("/api/dovrut/campaigns?scope=archived"),
      ]);
      setItems(itemsData.concepts);
      setProjects(projectsData.projects);
      setCampaigns(campaignsData.campaigns);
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

  const deleteItem = async (item: DovrutConcept) => {
    if (!window.confirm(`להעביר את ״${item.name}״ לסל המחזור?`)) return;
    try {
      await dovrutFetch(`/api/dovrut/concepts/${item.id}`, { method: "DELETE" });
      emitDovrutMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "מחיקה נכשלה");
    }
  };

  const rows = useMemo(() => {
    const key = searchKey(query);
    const all = {
      items: items.map((item) => ({
        id: item.id,
        name: item.name,
        href: `/dovrut/items/${item.id}`,
        meta: [item.project_name, formatDate(item.archived_at ?? item.updated_at)],
        item,
      })),
      projects: projects.map((project) => ({
        id: project.id,
        name: project.name,
        href: `/dovrut/projects/${project.id}`,
        meta: [project.campaign_name, formatDate(project.ended_at)],
        item: null,
      })),
      campaigns: campaigns.map((campaign) => ({
        id: campaign.id,
        name: campaign.name,
        href: null,
        meta: [campaign.description, formatDate(campaign.updated_at)],
        item: null,
      })),
    }[tab];
    return all.filter((row) => !key || searchKey([row.name, ...row.meta].join(" ")).includes(key));
  }, [items, projects, campaigns, tab, query]);

  const counts = { items: items.length, projects: projects.length, campaigns: campaigns.length };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-3 py-4 sm:px-6 sm:py-6">
      <div>
        <h1 className="text-2xl font-extrabold text-text-primary">ארכיון</h1>
        <p className="mt-1 text-sm text-text-secondary">מה שפורסם או הושלם</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={tab === id}
            onClick={() => setTab(id)}
            className={tab === id ? pillActiveClass : pillIdleClass}
          >
            {label} ({counts[id]})
          </button>
        ))}
      </div>
      <input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        aria-label="חיפוש בארכיון"
        placeholder="חיפוש בארכיון"
        className={fieldClass}
      />
      {error ? <p className="text-sm font-semibold text-rose-600">{error}</p> : null}
      <ul className="space-y-2">
        {rows.map((row) => (
          <li
            key={row.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface-1 px-4 py-3 shadow-[var(--shadow-soft)]"
          >
            <div className="min-w-0 flex-1">
              {row.href ? (
                <Link
                  href={row.href}
                  className="break-words text-base font-extrabold text-text-primary hover:text-accent-primary"
                >
                  {row.name}
                </Link>
              ) : (
                <p className="break-words text-base font-extrabold text-text-primary">{row.name}</p>
              )}
              {row.item ? <SocialKindBadge item={row.item} /> : null}
              <p className="mt-0.5 break-words text-xs text-text-secondary">
                {row.meta.filter(Boolean).join(" · ")}
              </p>
            </div>
            {row.item ? (
              canEdit ? (
                <button
                  type="button"
                  onClick={() => row.item && void deleteItem(row.item)}
                  className="rounded-xl bg-rose-500/10 px-3 py-2 text-sm font-bold text-rose-800 dark:text-rose-200"
                >
                  מחיקה
                </button>
              ) : null
            ) : (
              <EntityActions
                kind={tab === "projects" ? "project" : "campaign"}
                id={row.id}
                name={row.name}
                status="completed"
              />
            )}
          </li>
        ))}
      </ul>
      {rows.length === 0 && !error ? (
        <p className="py-8 text-center text-sm text-text-muted">
          {loading ? "טוען…" : query ? "לא נמצאו תוצאות" : "הארכיון ריק"}
        </p>
      ) : null}
    </div>
  );
}
