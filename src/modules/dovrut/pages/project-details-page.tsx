"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { EntityActions } from "@/modules/dovrut/components/entity-actions";
import { ItemColumns } from "@/modules/dovrut/components/project-accordion";
import { dovrutFetch } from "@/modules/dovrut/lib/dovrut-fetch";
import { useDovrutMutatedReload } from "@/modules/dovrut/lib/use-dovrut-reload";
import { domainLabel } from "@/modules/dovrut/lib/use-message-groups";
import type { DovrutConcept, DovrutProject } from "@/modules/dovrut/types";

export function DovrutProjectDetailsPage({ projectId }: { projectId: string }) {
  const router = useRouter();
  const [project, setProject] = useState<DovrutProject | null>(null);
  const [concepts, setConcepts] = useState<DovrutConcept[]>([]);
  const [published, setPublished] = useState<DovrutConcept[]>([]);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const [projectData, conceptsData, publishedData] = await Promise.all([
        dovrutFetch<{ project: DovrutProject | null }>(`/api/dovrut/projects/${projectId}`),
        dovrutFetch<{ concepts: DovrutConcept[] }>(
          `/api/dovrut/concepts?projectId=${projectId}&activeOnly=1`,
        ),
        dovrutFetch<{ concepts: DovrutConcept[] }>(
          `/api/dovrut/concepts?projectId=${projectId}&scope=archived`,
        ),
      ]);
      setProject(projectData.project ?? null);
      setConcepts(conceptsData.concepts);
      setPublished(publishedData.concepts);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "טעינה נכשלה");
    }
  }, [projectId]);

  useEffect(() => {
    void load();
  }, [load]);
  useDovrutMutatedReload(load);

  if (!project && !error) {
    return <div className="text-sm text-text-muted">טוען פרויקט…</div>;
  }
  if (!project) return <p className="text-sm text-rose-600">{error}</p>;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-3 py-4 sm:px-6 sm:py-6">
      <div>
        <Link href="/dovrut/projects" className="text-xs font-bold text-accent-primary">
          → חזרה לפרויקטים
        </Link>
        <h1 className="mt-2 break-words text-2xl font-black leading-tight text-text-primary sm:text-3xl">{project.name}</h1>
        {project.campaign_name ? (
          <p className="mt-1 text-sm font-bold text-accent-primary">קמפיין · {project.campaign_name}</p>
        ) : null}
        {project.description ? (
          <p className="mt-1 text-sm text-text-secondary">{project.description}</p>
        ) : null}
        {error ? <p className="mt-2 text-xs font-semibold text-rose-600">{error}</p> : null}
        {(project.domains ?? []).length > 0 || (project.target_audiences ?? []).length > 0 ? (
          <p className="mt-1 text-sm text-text-secondary">
            {[
              project.domains?.length ? `תחומים: ${project.domains.map(domainLabel).join(", ")}` : "",
              project.target_audiences?.length ? `קהלים: ${project.target_audiences.join(", ")}` : "",
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        ) : null}
        <div className="mt-3">
          <EntityActions
            kind="project"
            id={project.id}
            name={project.name}
            campaignId={project.campaign_id}
            status={project.status}
            onDone={(action) => {
              if (action === "delete") router.push("/dovrut/projects");
              if (action === "complete") router.push("/dovrut/projects/archive");
            }}
          />
        </div>
      </div>
      {concepts.length > 0 || published.length === 0 ? <ItemColumns items={concepts} /> : null}
      {published.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-lg font-extrabold text-text-primary">בארכיון</h2>
          <ItemColumns items={published} />
        </section>
      ) : null}
    </div>
  );
}
