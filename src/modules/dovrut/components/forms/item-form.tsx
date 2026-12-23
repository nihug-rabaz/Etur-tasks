"use client";

import { useEffect, useState } from "react";
import { AudienceChipPicker } from "@/modules/dovrut/components/audience-chip-picker";
import { DovrutCheckboxGroup } from "@/modules/dovrut/components/checkbox-group";
import { IntervieweePicker } from "@/modules/dovrut/components/interviewee-picker";
import {
  APPROVAL_STATUS_LABELS,
  DEFAULT_APPROVAL_FLAGS,
  getInitialApprovalStatus,
} from "@/modules/dovrut/lib/approval-flows";
import { emitDovrutMutated } from "@/modules/dovrut/lib/dovrut-fetch";
import { useMessageGroups } from "@/modules/dovrut/lib/use-message-groups";
import type {
  DovrutConceptType,
  DovrutInquirySubject,
  DovrutProject,
} from "@/modules/dovrut/types";

export function ItemCreateForm({
  layout = "stacked",
  defaultProjectId = "",
  onCreated,
}: {
  layout?: "stacked" | "grid";
  defaultProjectId?: string;
  onCreated?: () => void;
}) {
  const [projects, setProjects] = useState<DovrutProject[]>([]);
  const [name, setName] = useState("");
  const [details, setDetails] = useState("");
  const { audiences: audienceOptions, domains: domainOptions } = useMessageGroups();
  const [projectId, setProjectId] = useState(defaultProjectId);
  const [type, setType] = useState<DovrutConceptType>("article_interview");
  const [audiences, setAudiences] = useState<string[]>([]);
  const [domains, setDomains] = useState<string[]>([]);
  const [mediaOutlet, setMediaOutlet] = useState("");
  const [interviewer, setInterviewer] = useState("");
  const [interviewees, setInterviewees] = useState<string[]>([]);
  const [subjects, setSubjects] = useState<DovrutInquirySubject[]>([]);
  const [requiresChief, setRequiresChief] = useState(DEFAULT_APPROVAL_FLAGS.requires_chief_rabbi);
  const [requiresDeputy, setRequiresDeputy] = useState(
    DEFAULT_APPROVAL_FLAGS.requires_deputy_commander,
  );
  const [requiresBranch, setRequiresBranch] = useState(DEFAULT_APPROVAL_FLAGS.requires_branch_head);
  const [isDraft, setIsDraft] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    void fetch("/api/dovrut/inquiry-subjects")
      .then((response) => response.json())
      .then((data) => {
        setSubjects(Array.isArray(data.subjects) ? data.subjects : []);
      })
      .catch(() => setSubjects([]));
  }, []);

  useEffect(() => {
    if (defaultProjectId) {
      setProjectId(defaultProjectId);
      return;
    }
    void fetch("/api/dovrut/projects")
      .then((response) => response.json())
      .then((data) => {
        const rows = Array.isArray(data.projects) ? (data.projects as DovrutProject[]) : [];
        setProjects(rows.filter((row) => row.status === "active"));
      });
  }, [defaultProjectId]);

  const submit = async () => {
    if (!name.trim()) return;
    setSaving(true);
    setError("");
    try {
      const payload =
        type === "article_interview"
          ? {
              name: name.trim(),
              project_id: projectId || null,
              type,
              domains,
              domain: domains[0] ?? null,
              target_audiences: audiences,
              target_audience: audiences[0] ?? null,
              media_outlet: mediaOutlet.trim() || null,
              interviewer: interviewer.trim() || null,
              interviewees,
              details: details.trim() || null,
              needs_briefing: true,
              requires_chief_rabbi: requiresChief,
              requires_deputy_commander: requiresDeputy,
              requires_branch_head: requiresBranch,
              is_draft: isDraft,
            }
          : {
              name: name.trim(),
              project_id: projectId || null,
              type,
              content_type: "text",
              details: details.trim() || null,
              target_audiences: audiences,
              target_audience: audiences[0] ?? null,
              domains,
              is_draft: isDraft,
            };
      const response = await fetch("/api/dovrut/concepts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        setError("יצירת אייטם נכשלה");
        return;
      }
      setName("");
      setAudiences([]);
      setDomains([]);
      setDetails("");
      setMediaOutlet("");
      setInterviewer("");
      setInterviewees([]);
      setRequiresChief(DEFAULT_APPROVAL_FLAGS.requires_chief_rabbi);
      setRequiresDeputy(DEFAULT_APPROVAL_FLAGS.requires_deputy_commander);
      setRequiresBranch(DEFAULT_APPROVAL_FLAGS.requires_branch_head);
      setIsDraft(false);
      emitDovrutMutated();
      onCreated?.();
    } finally {
      setSaving(false);
    }
  };

  const previewFlags = {
    requires_chief_rabbi: requiresChief,
    requires_deputy_commander: requiresDeputy,
    requires_branch_head: requiresBranch,
  };

  return (
    <div className={layout === "grid" ? "grid gap-2 sm:grid-cols-2" : "space-y-3"}>
      <input
        value={name}
        onChange={(event) => setName(event.target.value)}
        placeholder="שם האייטם"
        className={`w-full rounded-xl bg-surface-2 px-3 py-2.5 text-sm font-semibold text-text-primary outline-none focus:ring-2 focus:ring-accent-primary/30 ${
 layout === "grid" ? "sm:col-span-2" : ""
 }`}
      />
      {defaultProjectId ? null : (
        <select
          value={projectId}
          onChange={(event) => setProjectId(event.target.value)}
          className={`w-full rounded-xl bg-surface-2 px-3 py-2.5 text-sm font-semibold text-text-primary outline-none focus:ring-2 focus:ring-accent-primary/30 ${
 layout === "grid" ? "sm:col-span-2" : ""
 }`}
        >
          <option value="">ללא פרויקט (אייטם עצמאי)</option>
          {projects.map((project) => (
            <option key={project.id} value={project.id}>
              {project.name}
            </option>
          ))}
        </select>
      )}
      <select
        value={type}
        onChange={(event) => setType(event.target.value as DovrutConceptType)}
        className="w-full rounded-xl bg-surface-2 px-3 py-2.5 text-sm font-semibold text-text-primary outline-none focus:ring-2 focus:ring-accent-primary/30"
      >
        <option value="article_interview">כתבה / ראיון</option>
        <option value="social_media">רשתות חברתיות</option>
      </select>
      <textarea
        value={details}
        onChange={(event) => setDetails(event.target.value)}
        aria-label="תיאור האייטם"
        placeholder="תיאור קצר (מופיע למאשרים ובתדרוך)"
        className={`min-h-20 w-full rounded-xl bg-surface-2 px-3 py-2.5 text-sm text-text-primary outline-none focus:ring-2 focus:ring-accent-primary/30 ${
          layout === "grid" ? "sm:col-span-2" : ""
        }`}
      />
      <AudienceChipPicker values={audiences} onChange={setAudiences} options={audienceOptions} />
      <DovrutCheckboxGroup
        label="תחומים"
        options={domainOptions}
        values={domains}
        onChange={setDomains}
      />
      {type === "article_interview" ? (
        <>
          <IntervieweePicker
            subjects={subjects}
            values={interviewees}
            onChange={setInterviewees}
          />
          <input
            value={mediaOutlet}
            onChange={(event) => setMediaOutlet(event.target.value)}
            placeholder="מערכת"
            className="w-full rounded-xl bg-surface-2 px-3 py-2.5 text-sm font-semibold text-text-primary outline-none focus:ring-2 focus:ring-accent-primary/30"
          />
          <input
            value={interviewer}
            onChange={(event) => setInterviewer(event.target.value)}
            placeholder="שם המראיין"
            className="w-full rounded-xl bg-surface-2 px-3 py-2.5 text-sm font-semibold text-text-primary outline-none focus:ring-2 focus:ring-accent-primary/30"
          />
          <div
            className={`space-y-2 rounded-xl bg-surface-2/50 p-3 ${
 layout === "grid" ? "sm:col-span-2" : ""
 }`}
          >
            <p className="text-xs font-bold text-text-secondary">אישורים נדרשים</p>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={requiresChief}
                onChange={(event) => setRequiresChief(event.target.checked)}
              />
              רבצ״ר
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={requiresDeputy}
                onChange={(event) => setRequiresDeputy(event.target.checked)}
              />
              רמ״ט
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={requiresBranch}
                onChange={(event) => setRequiresBranch(event.target.checked)}
              />
              רמ״ח
            </label>
            <p className="text-[11px] text-text-muted">
              התחלת אישור: {APPROVAL_STATUS_LABELS[getInitialApprovalStatus(previewFlags)]}
            </p>
          </div>
        </>
      ) : null}
      <label className="flex items-center gap-2 text-sm font-semibold">
        <input
          type="checkbox"
          checked={isDraft}
          onChange={(event) => setIsDraft(event.target.checked)}
        />
        שמור כטיוטה
      </label>
      <button
        type="button"
        disabled={saving || !name.trim()}
        onClick={() => void submit()}
        className={`rounded-xl bg-accent-primary px-4 py-2.5 text-sm font-bold text-white transition hover:brightness-105 disabled:opacity-40 ${
 layout === "grid" ? "sm:col-span-2 w-fit" : ""
 }`}
      >
        {saving ? "שומר…" : "צור אייטם"}
      </button>
      {error ? (
        <p className={`text-xs font-semibold text-rose-600 ${layout === "grid" ? "sm:col-span-2" : ""}`}>
          {error}
        </p>
      ) : null}
    </div>
  );
}
