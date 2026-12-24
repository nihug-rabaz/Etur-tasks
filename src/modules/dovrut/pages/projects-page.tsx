"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { EntityActions } from "@/modules/dovrut/components/entity-actions";
import { ProjectAccordion } from "@/modules/dovrut/components/project-accordion";
import { dovrutFetch } from "@/modules/dovrut/lib/dovrut-fetch";
import { useDovrutMutatedReload } from "@/modules/dovrut/lib/use-dovrut-reload";
import { fieldClass, pillActiveClass, pillIdleClass } from "@/modules/dovrut/lib/ui";
import { searchKey } from "@/modules/dovrut/lib/text";
import type { DovrutConcept, DovrutProject } from "@/modules/dovrut/types";

export function DovrutProjectsPage() {
  const searchParams = useSearchParams();
  const campaignFilter = searchParams.get("campaignId") ?? "";
  const [projects, setProjects] = useState<DovrutProject[]>([]);
  const [items, setItems] = useState<DovrutConcept[]>([]);
  const [query, setQuery] = useState("");
  const [draftsOnly, setDraftsOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (draftsOnly) params.set("scope", "drafts");
      if (campaignFilter) params.set("campaignId", campaignFilter);
      const [projectsData, itemsData] = await Promise.all([
        dovrutFetch<{ projects: DovrutProject[] }>(`/api/dovrut/projects?${params.toString()}`),
        dovrutFetch<{ concepts: DovrutConcept[] }>("/api/dovrut/concepts?activeOnly=1"),
      ]);
      setProjects(projectsData.projects);
      setItems(itemsData.concepts);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "טעינה נכשלה");
    } finally {
      setLoading(false);
    }
  }, [draftsOnly, campaignFilter]);

  useEffect(() => {
    void load();
  }, [load]);
  useDovrutMutatedReload(load);

  const filtered = useMemo(() => {
    const q = searchKey(query);
    if (!q) return projects;
    return projects.filter((project) =>
      [project.name, project.description, project.campaign_name].some((value) =>
        searchKey(value).includes(q),
      ),
    );
  }, [projects, query]);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-3 py-4 sm:px-6 sm:py-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-text-primary">פרויקטים</h1>
          <p className="mt-1 text-sm text-text-secondary">לחצו על פרויקט כדי לראות את האייטמים שלו</p>
        </div>
        <button
          type="button"
          aria-pressed={draftsOnly}
          onClick={() => setDraftsOnly((value) => !value)}
          className={draftsOnly ? pillActiveClass : pillIdleClass}
        >
          טיוטות
        </button>
      </div>
      {campaignFilter ? (
        <Link href="/dovrut/projects" className="text-sm font-bold text-accent-primary">
          מוצגים פרויקטים של קמפיין אחד. להצגת הכול ←
        </Link>
      ) : null}
      <input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        aria-label="חיפוש פרויקט"
        placeholder="חיפוש פרויקט"
        className={fieldClass}
      />
      {error ? <p className="text-sm font-semibold text-rose-600">{error}</p> : null}
      <div className="space-y-3">
        {filtered.map((project, index) => (
          <ProjectAccordion
            key={project.id}
            index={index}
            title={project.name}
            subtitle={project.campaign_name ? `קמפיין: ${project.campaign_name}` : project.description}
            href={`/dovrut/projects/${project.id}`}
            items={items.filter((item) => item.project_id === project.id)}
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
        ))}
        {filtered.length === 0 && !error ? (
          <p className="py-8 text-center text-sm text-text-muted">
            {loading ? "טוען פרויקטים…" : "אין פרויקטים"}
          </p>
        ) : null}
      </div>
    </div>
  );
}
