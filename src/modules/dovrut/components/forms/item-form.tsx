"use client";

import { useEffect, useState } from "react";
import { ApproverPicker } from "@/modules/dovrut/components/approver-picker";
import { DovrutCheckboxGroup } from "@/modules/dovrut/components/checkbox-group";
import {
  ChoiceButtons,
  ITEM_TYPE_OPTIONS,
  SOCIAL_KIND_OPTIONS,
} from "@/modules/dovrut/components/choice-buttons";
import { IntervieweePicker } from "@/modules/dovrut/components/interviewee-picker";
import { DEFAULT_APPROVAL_FLAGS } from "@/modules/dovrut/lib/approval-flows";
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
  const [approvers, setApprovers] = useState(DEFAULT_APPROVAL_FLAGS);
  const [socialKind, setSocialKind] = useState<"text" | "video" | null>(null);
  const [postText, setPostText] = useState("");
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
    if (!name.trim() || (type === "social_media" && !socialKind)) return;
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
              ...approvers,
              is_draft: isDraft,
            }
          : {
              name: name.trim(),
              project_id: projectId || null,
              type,
              content_type: socialKind,
              draft_text: socialKind === "text" ? postText.trim() || null : null,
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
      setApprovers(DEFAULT_APPROVAL_FLAGS);
      setSocialKind(null);
      setPostText("");
      setIsDraft(false);
      emitDovrutMutated();
      onCreated?.();
    } finally {
      setSaving(false);
    }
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
      <ChoiceButtons
        label="סוג האייטם"
        options={ITEM_TYPE_OPTIONS}
        value={type}
        onChange={setType}
      />
      {type === "social_media" ? (
        <>
          <ChoiceButtons
            label="מה מעלים? (חובה)"
            options={SOCIAL_KIND_OPTIONS}
            value={socialKind}
            onChange={setSocialKind}
          />
          {socialKind === "text" ? (
            <textarea
              value={postText}
              onChange={(event) => setPostText(event.target.value)}
              aria-label="תוכן הפוסט"
              placeholder="תוכן הפוסט (אפשר להשלים אחר כך)"
              className="min-h-28 w-full rounded-xl bg-surface-2 px-3 py-2.5 text-sm text-text-primary outline-none focus:ring-2 focus:ring-accent-primary/30 sm:col-span-2"
            />
          ) : null}
          {socialKind === "video" ? (
            <p className="text-sm text-text-secondary sm:col-span-2">
              את הסרטון מעלים בדף האייטם, אחרי היצירה.
            </p>
          ) : null}
        </>
      ) : null}
      <textarea
        value={details}
        onChange={(event) => setDetails(event.target.value)}
        aria-label="תיאור האייטם"
        placeholder="תיאור קצר (מופיע למאשרים)"
        className={`min-h-20 w-full rounded-xl bg-surface-2 px-3 py-2.5 text-sm text-text-primary outline-none focus:ring-2 focus:ring-accent-primary/30 ${
          layout === "grid" ? "sm:col-span-2" : ""
        }`}
      />
      <DovrutCheckboxGroup
        label="קהלי יעד"
        options={audienceOptions.map((value) => ({ value, label: value }))}
        values={audiences}
        onChange={setAudiences}
      />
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
          <ApproverPicker value={approvers} onChange={setApprovers} />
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
        disabled={saving || !name.trim() || (type === "social_media" && !socialKind)}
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
