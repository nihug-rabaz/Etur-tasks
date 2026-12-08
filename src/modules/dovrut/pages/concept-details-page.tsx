"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import type {
  DovrutActivityLog,
  DovrutAudienceMessage,
  DovrutConcept,
  DovrutInquirySubject,
  DovrutWorkStatus,
} from "@/modules/dovrut/types";
import { AudienceChipPicker } from "@/modules/dovrut/components/audience-chip-picker";
import { DovrutCheckboxGroup } from "@/modules/dovrut/components/checkbox-group";
import { BriefingPrintSheet } from "@/modules/dovrut/components/briefing-print-sheet";
import { IntervieweePicker } from "@/modules/dovrut/components/interviewee-picker";
import {
  WorkStatusTimeline,
  resolveConceptWorkStatus,
} from "@/modules/dovrut/components/work-status-timeline";
import { dovrutFetch } from "@/modules/dovrut/lib/dovrut-fetch";
import {
  DOMAIN_LABELS,
  WORK_STATUS_LABELS,
  WORK_STATUS_ORDER,
} from "@/modules/dovrut/lib/approval-flows";
import { buildInquiryParagraph } from "@/modules/dovrut/lib/inquiry-subjects";
import {
  APPROVAL_ROLE_SHORT_LABELS,
  getApprovalTrafficLights,
  getRequiredApprovalSteps,
  trafficLightColorClass,
  trafficLightLabel,
} from "@/modules/dovrut/lib/approval-traffic-light";

function formatWhen(iso: string | null | undefined): string {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleString("he-IL");
  } catch {
    return iso;
  }
}

function buildWhatsAppItemText(
  concept: DovrutConcept,
  intervieweeNames: string[],
): string {
  const lines = [
    `*${concept.name}*`,
    concept.project_name ? `פרויקט: ${concept.project_name}` : "",
    concept.media_outlet ? `מערכת: ${concept.media_outlet}` : "",
    concept.details ? concept.details.trim() : "",
  ].filter(Boolean);
  if (intervieweeNames.length > 0) {
    lines.push("", "*מרואיינים:*");
    for (const name of intervieweeNames) {
      lines.push(`• ${name}`);
    }
  }
  return lines.join("\n");
}

export function DovrutConceptDetailsPage({ conceptId }: { conceptId: string }) {
  const [concept, setConcept] = useState<DovrutConcept | null>(null);
  const [activity, setActivity] = useState<DovrutActivityLog[]>([]);
  const [notes, setNotes] = useState("");
  const [link, setLink] = useState("");
  const [publishLink, setPublishLink] = useState("");
  const [mediaOutlet, setMediaOutlet] = useState("");
  const [interviewer, setInterviewer] = useState("");
  const [audiences, setAudiences] = useState<string[]>([]);
  const [domains, setDomains] = useState<string[]>([]);
  const [interviewees, setInterviewees] = useState<string[]>([]);
  const [subjects, setSubjects] = useState<DovrutInquirySubject[]>([]);
  const [audienceMessages, setAudienceMessages] = useState<DovrutAudienceMessage[]>([]);
  const [needsBriefing, setNeedsBriefing] = useState(true);
  const [requiresChief, setRequiresChief] = useState(true);
  const [requiresDeputy, setRequiresDeputy] = useState(true);
  const [requiresBranch, setRequiresBranch] = useState(false);
  const [linkedTaskId, setLinkedTaskId] = useState("");
  const [draftText, setDraftText] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [openedBy, setOpenedBy] = useState("");
  const [showActivity, setShowActivity] = useState(false);
  const [showBriefing, setShowBriefing] = useState(false);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    void fetch("/api/auth/session")
      .then((response) => response.json())
      .then((data) => {
        const name =
          typeof data?.user?.name === "string" ? data.user.name.trim() : "";
        if (name) setOpenedBy(name);
      })
      .catch(() => undefined);
  }, []);

  const load = useCallback(async () => {
    const data = await dovrutFetch<{
      concept: DovrutConcept | null;
      activity: DovrutActivityLog[];
    }>(`/api/dovrut/concepts/${conceptId}`);
    const next = data.concept ?? null;
    setConcept(next);
    setActivity(Array.isArray(data.activity) ? data.activity : []);
    setNotes(next?.notes ?? "");
    setLink(next?.link ?? "");
    setPublishLink(next?.link ?? "");
    setMediaOutlet(next?.media_outlet ?? "");
    setInterviewer(next?.interviewer ?? "");
    setAudiences(
      next?.target_audiences?.length
        ? next.target_audiences
        : next?.target_audience
          ? [next.target_audience]
          : [],
    );
    setDomains(next?.domains?.length ? next.domains : next?.domain ? [next.domain] : []);
    setInterviewees(next?.interviewees ?? []);
    setNeedsBriefing(Boolean(next?.needs_briefing));
    setRequiresChief(Boolean(next?.requires_chief_rabbi));
    setRequiresDeputy(Boolean(next?.requires_deputy_commander));
    setRequiresBranch(Boolean(next?.requires_branch_head));
    setLinkedTaskId(next?.linked_task_id ?? "");
    setDraftText(next?.draft_text ?? next?.details ?? "");
  }, [conceptId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void (async () => {
      try {
        const response = await fetch("/api/dovrut/inquiry-subjects");
        const data = await response.json();
        setSubjects(Array.isArray(data.subjects) ? data.subjects : []);
      } catch {
        setSubjects([]);
      }
    })();
  }, []);

  useEffect(() => {
    if (audiences.length === 0) {
      setAudienceMessages([]);
      return;
    }
    void (async () => {
      try {
        const response = await fetch("/api/dovrut/audiences");
        const data = await response.json();
        const all = Array.isArray(data.messages)
          ? (data.messages as DovrutAudienceMessage[])
          : [];
        const audienceSet = new Set(audiences);
        const domainSet = new Set(domains);
        setAudienceMessages(
          all.filter((row) => {
            if (!audienceSet.has(row.audience)) return false;
            if (!row.domain) return true;
            if (domainSet.size === 0) return true;
            return domainSet.has(row.domain);
          }),
        );
      } catch {
        setAudienceMessages([]);
      }
    })();
  }, [audiences, domains]);

  const traffic = useMemo(
    () => (concept ? getApprovalTrafficLights(concept) : null),
    [concept],
  );

  const briefingInterviewees = useMemo(() => {
    return interviewees.map((name) => {
      const subject =
        subjects.find((row) => row.name.trim() === name.trim()) ??
        subjects.find(
          (row) => row.name.trim().toLowerCase() === name.trim().toLowerCase(),
        ) ??
        null;
      return {
        name,
        title: subject?.role_title?.trim() || null,
        paragraph: subject ? buildInquiryParagraph(subject) : null,
      };
    });
  }, [interviewees, subjects]);

  const saveFields = async () => {
    setSaving(true);
    setMessage("");
    try {
      const body: Record<string, unknown> = {
        notes,
        target_audiences: audiences,
        target_audience: audiences[0] ?? null,
        domains,
        domain: domains[0] ?? null,
        needs_briefing: needsBriefing,
        requires_chief_rabbi: requiresChief,
        requires_deputy_commander: requiresDeputy,
        requires_branch_head: requiresBranch,
        linked_task_id: linkedTaskId.trim() || null,
        interviewees,
      };
      if (concept?.type === "article_interview") {
        body.media_outlet = mediaOutlet.trim() || null;
        body.interviewer = interviewer.trim() || null;
        body.link = link.trim() || null;
      } else {
        body.draft_text = draftText;
        body.link = null;
      }
      await dovrutFetch(`/api/dovrut/concepts/${conceptId}`, {
        method: "PUT",
        body: JSON.stringify(body),
      });
      setMessage("נשמר");
      await load();
    } catch {
      setMessage("שמירה נכשלה");
    } finally {
      setSaving(false);
    }
  };

  const setWorkStatus = async (status: DovrutWorkStatus) => {
    if (!concept) return;
    const previous = concept;
    const field =
      concept.type === "article_interview" ? "work_status_article" : "work_status_social";
    setConcept({ ...concept, [field]: status });
    try {
      const data = await dovrutFetch<{ concept: DovrutConcept }>(
        `/api/dovrut/concepts/${conceptId}`,
        { method: "PUT", body: JSON.stringify({ [field]: status }) },
      );
      if (data.concept) setConcept(data.concept);
    } catch {
      setConcept(previous);
      setMessage("עדכון סטטוס נכשל");
    }
  };

  const advanceWorkStatus = async () => {
    if (!concept) return;
    const current = resolveConceptWorkStatus(concept);
    const index = WORK_STATUS_ORDER.indexOf(current);
    const next = WORK_STATUS_ORDER[index + 1];
    if (!next) return;
    await setWorkStatus(next);
    setMessage(
      next === "waiting_approvals"
        ? "עבר לשלב אישורים"
        : next === "production"
          ? "עבר לביצוע"
          : next === "approved"
            ? "עבר לפרסום"
            : "הסטטוס עודכן",
    );
  };

  const markBriefingDone = async () => {
    setSaving(true);
    setMessage("");
    try {
      const data = await dovrutFetch<{ concept: DovrutConcept }>(
        `/api/dovrut/concepts/${conceptId}`,
        { method: "PUT", body: JSON.stringify({ mark_briefing_done: true }) },
      );
      if (data.concept) setConcept(data.concept);
      setMessage("סומן תדרוך כבוצע");
    } catch {
      setMessage("סימון תדרוך נכשל");
    } finally {
      setSaving(false);
    }
  };

  const publishAndArchive = async () => {
    const trimmed = publishLink.trim() || link.trim();
    if (!trimmed) {
      setMessage("יש להזין קישור לפרסום");
      return;
    }
    setSaving(true);
    setMessage("");
    try {
      await dovrutFetch(`/api/dovrut/concepts/${conceptId}`, {
        method: "PUT",
        body: JSON.stringify({ publish_link: trimmed }),
      });
      const data = await dovrutFetch<{ concept: DovrutConcept }>(
        `/api/dovrut/concepts/${conceptId}`,
        { method: "PUT", body: JSON.stringify({ archive: true }) },
      );
      if (data.concept) setConcept(data.concept);
      setLink(trimmed);
      setPublishLink(trimmed);
      setMessage("פורסם ונסגר לארכיון");
    } catch {
      setMessage("פרסום/ארכוב נכשל");
    } finally {
      setSaving(false);
    }
  };

  const copyWhatsApp = async () => {
    if (!concept) return;
    const text = buildWhatsAppItemText(concept, interviewees);
    await navigator.clipboard.writeText(text);
    setMessage("הועתק לפורמט וואטסאפ");
  };

  const sendDucInquiry = async () => {
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch(`/api/dovrut/concepts/${conceptId}/duc-inquiry`, {
        method: "POST",
      });
      const data = await response.json();
      if (!response.ok) {
        setMessage(data.error || "שליחה לדוצ נכשלה");
        return;
      }
      if (data.waMeUrl) {
        window.open(data.waMeUrl as string, "_blank", "noopener,noreferrer");
        setMessage("נפתח WhatsApp לדוצ עם התחקורים");
        return;
      }
      if (typeof data.text === "string" && data.text.trim()) {
        await navigator.clipboard.writeText(data.text);
        setMessage("אין מספר דוצ/דוצה בהגדרות — הטקסט הועתק");
        return;
      }
      setMessage("אין מספר דוצ/דוצה בהגדרות העבודה");
    } catch {
      setMessage("שליחה לדוצ נכשלה");
    } finally {
      setSaving(false);
    }
  };

  const openApprovalWhatsApp = async () => {
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch(`/api/dovrut/concepts/${conceptId}/approval-link`, {
        method: "POST",
      });
      const data = await response.json();
      if (!response.ok) {
        setMessage(data.error || "יצירת קישור נכשלה");
        return;
      }
      if (data.concept) setConcept(data.concept as DovrutConcept);
      if (data.waMeUrl) {
        window.open(data.waMeUrl as string, "_blank", "noopener,noreferrer");
        setMessage("סומן כנשלח · נפתח wa.me");
      } else {
        await navigator.clipboard.writeText(String(data.url ?? ""));
        setMessage("סומן כנשלח · אין טלפון — הקישור הועתק");
      }
    } catch {
      setMessage("יצירת קישור נכשלה");
    } finally {
      setSaving(false);
    }
  };

  const runAiWording = async () => {
    if (!draftText.trim()) return;
    setAiBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/dovrut/ai/wording", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: draftText, audience: audiences[0] || undefined }),
      });
      const data = await response.json();
      if (!response.ok) {
        setMessage(data.error || "ניסוח AI נכשל");
        return;
      }
      setDraftText(data.text ?? draftText);
      setMessage("נוסח עודכן");
    } finally {
      setAiBusy(false);
    }
  };

  if (!concept) return <div className="text-sm text-text-muted">טוען אייטם…</div>;

  const currentWork = resolveConceptWorkStatus(concept);
  const isArticle = concept.type === "article_interview";
  const requiredSteps = isArticle ? getRequiredApprovalSteps(concept) : [];

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5 px-3 py-4 sm:px-6 sm:py-6">
      <div className="print:hidden">
        <div className="flex items-center justify-between gap-3">
          <Link href="/dovrut/items" className="text-xs font-bold text-accent-primary">
            ← חזרה לאייטמים
          </Link>
          <button
            type="button"
            onClick={() =>
              void fetch(`/api/dovrut/concepts/${conceptId}`, { method: "DELETE" }).then(() => {
                window.location.href = "/dovrut/recycle-bin";
              })
            }
            className="rounded-xl bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700"
          >
            מחק לסל מחזור
          </button>
        </div>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="break-words text-xl font-bold text-text-primary">{concept.name}</h1>
            <p className="mt-1 text-sm text-text-muted">
              {concept.project_name || "ללא פרויקט"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setEditing((value) => !value)}
            className="shrink-0 rounded-xl bg-surface-2 px-3 py-1.5 text-xs font-bold"
          >
            {editing ? "סיום עריכה" : "עריכה"}
          </button>
        </div>
        <div className="mt-2 flex flex-wrap gap-2 text-[11px] font-semibold text-text-muted">
          {concept.briefing_done_at ? (
            <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-emerald-800 dark:text-emerald-200">
              תדרוך: {formatWhen(concept.briefing_done_at)}
            </span>
          ) : null}
          {concept.archived_at ? (
            <span className="rounded-full bg-slate-500/15 px-2.5 py-1">
              בארכיון: {formatWhen(concept.archived_at)}
            </span>
          ) : null}
          {concept.approval_dispatch_sent_at ? (
            <span className="rounded-full bg-sky-500/15 px-2.5 py-1 text-sky-800 dark:text-sky-200">
              נשלח לאישור: {formatWhen(concept.approval_dispatch_sent_at)}
            </span>
          ) : null}
        </div>
      </div>

      <section className="dashboard-glass rounded-3xl p-4 sm:p-5 print:hidden">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold text-text-primary">סטטוס עבודה</h2>
          <span className="rounded-full bg-accent-primary/12 px-2.5 py-1 text-[11px] font-bold text-accent-primary">
            {WORK_STATUS_LABELS[currentWork]}
          </span>
        </div>
        <WorkStatusTimeline
          currentStatus={currentWork}
          disabled={saving}
          onStatusChange={(status) => void setWorkStatus(status)}
        />
        {WORK_STATUS_ORDER.indexOf(currentWork) < WORK_STATUS_ORDER.length - 1 ? (
          <button
            type="button"
            disabled={saving}
            onClick={() => void advanceWorkStatus()}
            className="mt-3 rounded-xl bg-accent-primary px-4 py-2 text-sm font-bold text-white disabled:opacity-40"
          >
            {currentWork === "planning"
              ? "סיים תכנון → אישורים"
              : currentWork === "waiting_approvals"
                ? "סיים אישורים → ביצוע"
                : "סיים ביצוע → פרסום"}
          </button>
        ) : null}
      </section>

      {isArticle ? (
        <section className="dashboard-glass rounded-3xl p-4 print:hidden">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold">ציר אישורים · רבנות</h2>
              <p className="mt-0.5 text-[11px] text-text-muted">
                מוצגים רק מאשרים שנדרשים לאייטם
              </p>
            </div>
            <button
              type="button"
              disabled={saving || !concept.approval_status || concept.approval_status === "approved"}
              onClick={() => void openApprovalWhatsApp()}
              className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white disabled:opacity-40"
            >
              שלח לאישור ב‑WhatsApp
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {requiredSteps.length === 0 ? (
              <p className="text-xs text-text-muted">לא נדרשים אישורי רבנות לאייטם זה</p>
            ) : (
              requiredSteps.map((step) => {
                const status = traffic?.[step] ?? "pending";
                return (
                  <div
                    key={step}
                    className={`min-w-[6.5rem] rounded-2xl border px-3 py-2.5 text-xs font-bold ${trafficLightColorClass(status)}`}
                    title={trafficLightLabel(status)}
                  >
                    <p className="text-sm">{APPROVAL_ROLE_SHORT_LABELS[step]}</p>
                    <p className="mt-1 text-[11px] font-semibold opacity-95">
                      {trafficLightLabel(status)}
                    </p>
                  </div>
                );
              })
            )}
          </div>
          {concept.last_approval_note ? (
            <p className="mt-3 rounded-xl bg-surface-2/70 px-3 py-2 text-xs text-text-secondary">
              הערת מאשר אחרונה: {concept.last_approval_note}
            </p>
          ) : null}
          {concept.rejection_reason ? (
            <p className="mt-2 rounded-xl bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-200">
              דחייה: {concept.rejection_reason}
            </p>
          ) : null}
          <div className="mt-4 border-t border-border-weak/60 pt-3">
            <h3 className="text-xs font-extrabold text-text-secondary">ציר דוצ</h3>
            <p className="mt-1 text-[11px] text-text-muted">
              שליחת תחקורים לדוצ/דוצה בוואטסאפ (לא PDF)
            </p>
            <button
              type="button"
              disabled={saving}
              onClick={() => void sendDucInquiry()}
              className="mt-2 rounded-lg bg-sky-600 px-2.5 py-1 text-[11px] font-bold text-white disabled:opacity-40"
            >
              שלח תחקורים לדוצ
            </button>
          </div>
        </section>
      ) : null}

      {!editing ? (
        <section className="dashboard-glass rounded-3xl p-4 print:hidden">
          <h2 className="mb-3 text-sm font-extrabold">מידע על האייטם</h2>
          <div className="flex flex-wrap gap-2">
            {(concept.target_audiences?.length
              ? concept.target_audiences
              : concept.target_audience
                ? [concept.target_audience]
                : []
            ).map((audience) => (
              <span
                key={audience}
                className="rounded-full bg-violet-500/12 px-2.5 py-1 text-[11px] font-bold text-violet-800 dark:text-violet-200"
              >
                {audience}
              </span>
            ))}
            {(concept.domains?.length
              ? concept.domains
              : concept.domain
                ? [concept.domain]
                : []
            ).map((domain) => (
              <span
                key={domain}
                className="rounded-full bg-amber-500/12 px-2.5 py-1 text-[11px] font-bold text-amber-900 dark:text-amber-100"
              >
                {DOMAIN_LABELS[domain] ?? domain}
              </span>
            ))}
            {concept.media_outlet ? (
              <span className="rounded-full bg-surface-2 px-2.5 py-1 text-[11px] font-bold">
                מערכת: {concept.media_outlet}
              </span>
            ) : null}
            {concept.interviewer ? (
              <span className="rounded-full bg-surface-2 px-2.5 py-1 text-[11px] font-bold">
                מראיין: {concept.interviewer}
              </span>
            ) : null}
          </div>
          {interviewees.length > 0 ? (
            <div className="mt-3">
              <p className="text-[11px] font-bold text-text-secondary">מרואיינים</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {interviewees.map((name) => (
                  <span
                    key={name}
                    className="rounded-full bg-emerald-500/12 px-2.5 py-1 text-[11px] font-bold text-emerald-800 dark:text-emerald-200"
                  >
                    {name}
                  </span>
                ))}
              </div>
            </div>
          ) : null}
          {concept.details ? (
            <p className="mt-3 whitespace-pre-wrap text-sm text-text-secondary">{concept.details}</p>
          ) : null}
          {notes ? (
            <p className="mt-2 whitespace-pre-wrap text-xs text-text-muted">הערות: {notes}</p>
          ) : null}
        </section>
      ) : null}

      {isArticle && (currentWork === "production" || currentWork === "approved") ? (
        <section className="dashboard-glass rounded-3xl p-4 print:hidden">
          <h2 className="mb-3 text-sm font-extrabold">ביצוע</h2>
          <div className="flex flex-wrap gap-2">
            {concept.needs_briefing ? (
              <button
                type="button"
                disabled={saving || Boolean(concept.briefing_done_at)}
                onClick={() => void markBriefingDone()}
                className="rounded-xl bg-accent-primary px-4 py-2 text-sm font-bold text-white disabled:opacity-40"
              >
                {concept.briefing_done_at ? "תדרוך בוצע" : "בוצע תדרוך"}
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setShowBriefing(true)}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-bold text-white"
            >
              הצג דף תדרוך
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="rounded-xl bg-surface-2 px-4 py-2 text-sm font-bold"
            >
              הדפס / PDF תדרוך
            </button>
            <button
              type="button"
              onClick={() => void copyWhatsApp()}
              className="rounded-xl bg-emerald-600/90 px-4 py-2 text-sm font-bold text-white"
            >
              העתק לוואטסאפ
            </button>
          </div>

          {audienceMessages.length > 0 ? (
            <div className="mt-4 space-y-2">
              <p className="text-xs font-bold text-text-secondary">מסרים לקהל יעד</p>
              <ul className="flex flex-wrap gap-2">
                {audienceMessages.map((row) => (
                  <li
                    key={row.id}
                    className="min-w-[10rem] max-w-full flex-1 rounded-2xl bg-surface-2/60 px-3 py-2 text-sm shadow-[var(--shadow-soft)]"
                  >
                    <p className="font-bold">{row.title}</p>
                    <p className="text-[11px] text-text-muted">
                      {row.audience}
                      {row.domain ? ` · ${DOMAIN_LABELS[row.domain] ?? row.domain}` : ""}
                    </p>
                    {row.body ? (
                      <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-text-secondary">
                        {row.body}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="mt-3 text-xs text-text-muted">אין מסרים תואמים לקהלים/תחומים</p>
          )}
        </section>
      ) : null}

      {editing ? (
      <section className="dashboard-glass rounded-3xl p-4 print:hidden">
        <h2 className="mb-3 text-sm font-extrabold">עריכת אייטם</h2>
        <div className="grid gap-2">
          <AudienceChipPicker values={audiences} onChange={setAudiences} />
          <DovrutCheckboxGroup
            label="תחומים"
            options={Object.entries(DOMAIN_LABELS).map(([value, label]) => ({ value, label }))}
            values={domains}
            onChange={setDomains}
          />
          {isArticle ? (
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
                className="rounded-xl bg-surface-2 px-3 py-2 text-sm outline-none"
              />
              <input
                value={interviewer}
                onChange={(event) => setInterviewer(event.target.value)}
                placeholder="שם המראיין (אופציונלי)"
                className="rounded-xl bg-surface-2 px-3 py-2 text-sm outline-none"
              />
              <input
                value={link}
                onChange={(event) => setLink(event.target.value)}
                placeholder="קישור (כתבה/ראיון)"
                className="rounded-xl bg-surface-2 px-3 py-2 text-sm outline-none"
              />
              <div className="space-y-2 rounded-xl bg-surface-2/50 p-3">
                <p className="text-xs font-bold text-text-secondary">אישורים נדרשים</p>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={requiresChief}
                    onChange={(e) => setRequiresChief(e.target.checked)}
                  />
                  רבצ״ר
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={requiresDeputy}
                    onChange={(e) => setRequiresDeputy(e.target.checked)}
                  />
                  רמ״ט
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={requiresBranch}
                    onChange={(e) => setRequiresBranch(e.target.checked)}
                  />
                  רמ״ח
                </label>
              </div>
            </>
          ) : (
            <>
              <textarea
                value={draftText}
                onChange={(event) => setDraftText(event.target.value)}
                placeholder="טיוטת תוכן לרשתות"
                className="min-h-28 rounded-xl bg-surface-2 px-3 py-2 text-sm outline-none"
              />
              <button
                type="button"
                disabled={aiBusy || !draftText.trim()}
                onClick={() => void runAiWording()}
                className="rounded-xl bg-accent-primary px-4 py-2 text-sm font-bold text-white transition hover:brightness-105 disabled:opacity-40"
              >
                {aiBusy ? "מנסח…" : "שפר ניסוח (AI)"}
              </button>
            </>
          )}
          <input
            value={linkedTaskId}
            onChange={(event) => setLinkedTaskId(event.target.value)}
            placeholder="מזהה משימה מקושרת (UUID, אופציונלי)"
            className="rounded-xl bg-surface-2 px-3 py-2 text-sm outline-none"
            dir="ltr"
          />
          <textarea
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="הערות"
            className="min-h-24 rounded-xl bg-surface-2 px-3 py-2 text-sm outline-none"
          />
          <button
            type="button"
            disabled={saving}
            onClick={() => void saveFields().then(() => setEditing(false))}
            className="rounded-xl bg-accent-primary px-4 py-2 text-sm font-bold text-white disabled:opacity-40"
          >
            שמור
          </button>
        </div>
      </section>
      ) : null}

      {isArticle ? (
        <section className="dashboard-glass rounded-3xl p-4 print:hidden">
          <h2 className="mb-3 text-sm font-extrabold">פרסום וסגירה</h2>
          <input
            value={publishLink}
            onChange={(event) => setPublishLink(event.target.value)}
            placeholder="קישור לכתבה/ראיון שפורסם"
            className="mb-2 w-full rounded-xl bg-surface-2 px-3 py-2 text-sm outline-none"
            dir="ltr"
          />
          <button
            type="button"
            disabled={saving}
            onClick={() => void publishAndArchive()}
            className="rounded-xl bg-slate-800 px-4 py-2 text-sm font-bold text-white disabled:opacity-40 dark:bg-slate-200 dark:text-slate-900"
          >
            סגור ושגר לארכיון
          </button>
        </section>
      ) : null}

      <div className="print:hidden">
        <button
          type="button"
          onClick={() => setShowActivity(true)}
          className="rounded-lg px-2 py-1 text-[11px] font-semibold text-text-muted underline-offset-2 hover:text-text-secondary hover:underline"
        >
          היסטוריית פעילות
          {activity.length > 0 ? ` (${activity.length})` : ""}
        </button>
      </div>

      {showActivity ? (
        <div className="fixed inset-0 z-50 print:hidden">
          <button
            type="button"
            aria-label="סגור היסטוריה"
            className="absolute inset-0 bg-black/30"
            onClick={() => setShowActivity(false)}
          />
          <aside className="absolute inset-y-0 end-0 flex w-full max-w-sm flex-col bg-surface-1 shadow-2xl">
            <div className="flex items-center justify-between border-b border-surface-2 px-4 py-3">
              <h2 className="text-sm font-extrabold">טיימליין פעילות</h2>
              <button
                type="button"
                onClick={() => setShowActivity(false)}
                className="rounded-lg bg-surface-2 px-2.5 py-1 text-[11px] font-bold"
              >
                סגור
              </button>
            </div>
            <ul className="flex-1 space-y-2 overflow-y-auto p-4">
              {activity.map((row) => (
                <li
                  key={row.id}
                  className="rounded-xl border-s-2 border-accent-primary/40 bg-surface-2/50 px-3 py-2 text-xs"
                >
                  <p className="font-bold text-text-primary">
                    {row.details || row.action_type} · {row.user_name}
                  </p>
                  <p className="text-text-muted">
                    {row.field_changed
                      ? `${row.field_changed}: ${row.old_value ?? "—"} → ${row.new_value ?? "—"}`
                      : null}
                  </p>
                  <p className="mt-0.5 text-[10px] text-text-muted">
                    {new Date(row.created_at).toLocaleString("he-IL")}
                  </p>
                </li>
              ))}
              {activity.length === 0 ? (
                <p className="text-sm text-text-muted">אין היסטוריה</p>
              ) : null}
            </ul>
          </aside>
        </div>
      ) : null}

      <BriefingPrintSheet
        concept={concept}
        notes={notes}
        openedBy={openedBy}
        interviewees={briefingInterviewees}
        messages={audienceMessages}
      />

      {showBriefing ? (
        <div className="fixed inset-0 z-50 print:hidden">
          <button
            type="button"
            aria-label="סגור תדרוך"
            className="absolute inset-0 bg-black/45"
            onClick={() => setShowBriefing(false)}
          />
          <div className="absolute inset-x-3 top-[6%] bottom-[6%] mx-auto flex max-w-3xl flex-col overflow-hidden rounded-3xl bg-surface-1 shadow-2xl sm:inset-x-6">
            <div className="flex items-center justify-between gap-2 border-b border-surface-2 px-4 py-3">
              <h2 className="text-sm font-extrabold">דף תדרוך</h2>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="rounded-lg bg-surface-2 px-2.5 py-1 text-[11px] font-bold"
                >
                  הדפס / PDF
                </button>
                <button
                  type="button"
                  onClick={() => setShowBriefing(false)}
                  className="rounded-lg bg-accent-primary px-2.5 py-1 text-[11px] font-bold text-white"
                >
                  סגור
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-3 sm:p-4">
              <BriefingPrintSheet
                concept={concept}
                notes={notes}
                openedBy={openedBy}
                interviewees={briefingInterviewees}
                messages={audienceMessages}
                variant="screen"
              />
            </div>
          </div>
        </div>
      ) : null}

      {message ? (
        <p className="text-xs font-semibold text-accent-primary print:hidden">{message}</p>
      ) : null}
    </div>
  );
}
