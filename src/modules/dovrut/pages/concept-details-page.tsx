"use client";

import Link from "next/link";
import { CheckCircle2, Clock, Eye, Pencil, Send, XCircle } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type {
  DovrutActivityLog,
  DovrutConcept,
  DovrutInquirySubject,
  DovrutWorkStatus,
} from "@/modules/dovrut/types";
import { AudienceChipPicker } from "@/modules/dovrut/components/audience-chip-picker";
import { DovrutCheckboxGroup } from "@/modules/dovrut/components/checkbox-group";
import { BriefingDialog } from "@/modules/dovrut/components/briefing-dialog";
import { BriefingPrintSheet } from "@/modules/dovrut/components/briefing-print-sheet";
import { IntervieweePicker } from "@/modules/dovrut/components/interviewee-picker";
import { TitledPanel } from "@/modules/dovrut/components/titled-panel";
import { WhatsAppIcon } from "@/modules/dovrut/components/whatsapp-icon";
import {
  WorkStatusTimeline,
  resolveConceptWorkStatus,
} from "@/modules/dovrut/components/work-status-timeline";
import { dovrutFetch, emitDovrutMutated } from "@/modules/dovrut/lib/dovrut-fetch";
import {
  WORK_STATUS_LABELS,
  WORK_STATUS_ORDER,
} from "@/modules/dovrut/lib/approval-flows";
import {
  isWaitingForApprover,
  itemAudiences,
  itemDomains,
  itemStatusClass,
  itemStatusLabel,
} from "@/modules/dovrut/lib/item-display";
import { copyText, needsPaste, openWhatsApp, PASTE_HINT } from "@/modules/dovrut/lib/open-whatsapp";
import { fieldClass, secondaryButtonClass } from "@/modules/dovrut/lib/ui";
import {
  domainLabel,
  messagesForItem,
  useMessageGroups,
} from "@/modules/dovrut/lib/use-message-groups";
import { useDovrutPermissions } from "@/modules/dovrut/lib/use-dovrut-permissions";
import {
  APPROVAL_ROLE_SHORT_LABELS,
  getApprovalTrafficLights,
  getRequiredApprovalSteps,
  trafficLightLabel,
  type ApprovalTrafficLightStatus,
} from "@/modules/dovrut/lib/approval-traffic-light";

const APPROVAL_CARD: Record<ApprovalTrafficLightStatus, string> = {
  approved: "bg-emerald-500/15 text-emerald-900 dark:text-emerald-200",
  current: "bg-amber-500/20 text-amber-950 dark:text-amber-100",
  rejected: "bg-rose-500/15 text-rose-900 dark:text-rose-200",
  pending: "bg-surface-2/70 text-text-secondary",
  skipped: "bg-surface-2/70 text-text-muted",
};

function formatWhen(iso: string | null | undefined): string {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleString("he-IL");
  } catch {
    return iso;
  }
}

export function DovrutConceptDetailsPage({ conceptId }: { conceptId: string }) {
  const { canEdit } = useDovrutPermissions();
  const [concept, setConcept] = useState<DovrutConcept | null>(null);
  const [activity, setActivity] = useState<DovrutActivityLog[]>([]);
  const [name, setName] = useState("");
  const [details, setDetails] = useState("");
  const [notes, setNotes] = useState("");
  const [link, setLink] = useState("");
  const [publishLink, setPublishLink] = useState("");
  const [mediaOutlet, setMediaOutlet] = useState("");
  const [interviewer, setInterviewer] = useState("");
  const [audiences, setAudiences] = useState<string[]>([]);
  const [domains, setDomains] = useState<string[]>([]);
  const [interviewees, setInterviewees] = useState<string[]>([]);
  const [subjects, setSubjects] = useState<DovrutInquirySubject[]>([]);
  const { messages: allMessages, audiences: audienceOptions, domains: domainOptions } = useMessageGroups();
  const [needsBriefing, setNeedsBriefing] = useState(true);
  const [requiresChief, setRequiresChief] = useState(true);
  const [requiresDeputy, setRequiresDeputy] = useState(true);
  const [requiresBranch, setRequiresBranch] = useState(false);
  const [linkedTaskId, setLinkedTaskId] = useState("");
  const [draftText, setDraftText] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [showActivity, setShowActivity] = useState(false);
  const [briefingMode, setBriefingMode] = useState<"view" | "send" | null>(null);
  const closeBriefing = useCallback(() => setBriefingMode(null), []);
  const [editing, setEditing] = useState(false);

  const load = useCallback(async (resetForm = true) => {
    const data = await dovrutFetch<{
      concept: DovrutConcept | null;
      activity: DovrutActivityLog[];
    }>(`/api/dovrut/concepts/${conceptId}`);
    const next = data.concept ?? null;
    setConcept(next);
    setActivity(Array.isArray(data.activity) ? data.activity : []);
    // Actions outside the edit form must not wipe what is being typed in it.
    if (!resetForm) return;
    setName(next?.name ?? "");
    setDetails(next?.details ?? "");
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
    load().catch((error) =>
      setMessage(error instanceof Error ? error.message : "טעינת האייטם נכשלה"),
    );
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

  const traffic = useMemo(
    () => (concept ? getApprovalTrafficLights(concept) : null),
    [concept],
  );

  const briefingSections = useMemo(
    () =>
      concept ? messagesForItem(allMessages, itemAudiences(concept), itemDomains(concept)) : [],
    [concept, allMessages],
  );

  const saveFields = async () => {
    setSaving(true);
    setMessage("");
    try {
      const body: Record<string, unknown> = {
        name: name.trim() || concept?.name,
        details: details.trim() || null,
        notes,
        target_audiences: audiences,
        target_audience: audiences[0] ?? null,
        domains,
        domain: domains[0] ?? null,
        needs_briefing: needsBriefing,
        requires_chief_rabbi: requiresChief,
        requires_deputy_commander: requiresDeputy,
        requires_branch_head: requiresBranch,
        interviewees,
      };
      // Only when it was edited: a task may have been linked since the page was opened.
      if (linkedTaskId.trim() !== (concept?.linked_task_id ?? "")) {
        body.linked_task_id = linkedTaskId.trim() || null;
      }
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
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "שמירה נכשלה");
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

  const update = async (body: Record<string, unknown>, done: string) => {
    setSaving(true);
    setMessage("");
    try {
      const data = await dovrutFetch<{ concept: DovrutConcept }>(
        `/api/dovrut/concepts/${conceptId}`,
        { method: "PUT", body: JSON.stringify(body) },
      );
      setConcept(data.concept);
      setLink(data.concept.link ?? "");
      setMessage(done);
      emitDovrutMutated();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "העדכון נכשל");
    } finally {
      setSaving(false);
    }
  };

  const setBriefed = (done: boolean) =>
    update(
      { mark_briefing_done: done },
      done ? "סומן שהמרואיינים תודרכו. האייטם ממתין לפרסום." : "סימון התדרוך בוטל",
    );

  const publishAndArchive = () =>
    update({ publish: { link: publishLink.trim() || null } }, "האייטם פורסם ועבר לארכיון");

  const sendWhatsApp = async (
    endpoint: string,
    body: unknown,
    recipient: string,
  ) => {
    setSaving(true);
    setMessage("");
    try {
      const data = await dovrutFetch<{
        waMeUrl: string;
        text?: string;
        message?: string;
        phoneConfigured: boolean;
      }>(endpoint, { method: "POST", body: JSON.stringify(body) });
      const copied = await copyText(data.text ?? data.message ?? "");
      setMessage(
        [
          data.phoneConfigured
            ? `ההודעה ל${recipient} נפתחה בוואטסאפ, נשאר ללחוץ שם על שליחה.`
            : `אין טלפון ל${recipient} ב״ניהול מאשרים״, אז בחרו איש קשר בוואטסאפ.`,
          copied ? "ההודעה גם הועתקה." : "",
        ].join(" "),
      );
      if (needsPaste(data.waMeUrl, copied)) setMessage(PASTE_HINT);
      await load(false);
      emitDovrutMutated();
      openWhatsApp(data.waMeUrl, copied);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "השליחה נכשלה");
    } finally {
      setSaving(false);
    }
  };

  const openApprovalWhatsApp = () =>
    sendWhatsApp("/api/dovrut/approvals/send", { conceptIds: [conceptId] }, "מאשר");

  const sendDucInquiry = () =>
    sendWhatsApp(`/api/dovrut/concepts/${conceptId}/duc-inquiry`, {}, "דו״צ");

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

  if (!concept) {
    return <div className="p-6 text-sm text-text-muted">{message || "טוען אייטם…"}</div>;
  }

  const currentWork = resolveConceptWorkStatus(concept);
  const isArticle = concept.type === "article_interview";
  const requiredSteps = isArticle ? getRequiredApprovalSteps(concept) : [];
  const briefed = Boolean(concept.briefing_done_at);
  const canMarkBriefed = currentWork === "production" || currentWork === "waiting_publish";
  const shownAudiences = itemAudiences(concept);
  const shownDomains = itemDomains(concept);
  // Without required approvals the next station after planning is ביצוע.
  const stations = WORK_STATUS_ORDER.filter(
    (status) =>
      status !== "waiting_approvals" || currentWork === status || requiredSteps.length > 0,
  );
  const nextStatus = stations[stations.indexOf(currentWork) + 1];

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-3 py-4 sm:px-6 sm:py-6">
      <div className="print:hidden">
        <Link href="/dovrut/items" className="text-sm font-bold text-accent-primary">
          → חזרה לאייטמים
        </Link>
        <div className="mt-2 flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="break-words text-2xl font-black leading-tight text-text-primary sm:text-3xl">
              {concept.name}
            </h1>
            <p className="mt-1 text-sm text-text-secondary">
              {concept.project_name || "ללא פרויקט"}
              {concept.archived_at ? ` · בארכיון מאז ${formatWhen(concept.archived_at)}` : ""}
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-2">
            <span
              className={`rounded-full px-3 py-1.5 text-sm font-extrabold ${itemStatusClass(concept)}`}
            >
              {itemStatusLabel(concept)}
            </span>
            {canEdit ? (
              <button
                type="button"
                onClick={() => setEditing((value) => !value)}
                className={secondaryButtonClass}
              >
                <Pencil size={15} aria-hidden />
                {editing ? "סגור עריכה" : "עריכה"}
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {message ? (
        <p
          role="status"
          className="rounded-2xl bg-accent-primary/10 px-4 py-3 text-sm font-bold text-accent-primary print:hidden"
        >
          {message}
        </p>
      ) : null}

      <section
        aria-label="ציר האייטם"
        className="dashboard-glass rounded-3xl p-4 print:hidden sm:p-5"
      >
        <WorkStatusTimeline
          currentStatus={currentWork}
          withApprovals={isArticle}
          disabled={saving || Boolean(concept.archived_at)}
          readOnly={!canEdit}
          onStatusChange={(status) => void setWorkStatus(status)}
        />
        {canEdit && nextStatus && currentWork !== "approved" && !concept.archived_at ? (
          <button
            type="button"
            disabled={saving}
            onClick={() => void setWorkStatus(nextStatus)}
            className="mt-2 text-sm font-bold text-accent-primary disabled:opacity-40"
          >
            העבר ידנית ל״{WORK_STATUS_LABELS[nextStatus]}״ ←
          </button>
        ) : null}
      </section>

      {editing ? (
      <section className="dashboard-glass rounded-3xl p-4 print:hidden">
        <h2 className="mb-3 text-sm font-extrabold">עריכת אייטם</h2>
        <div className="grid gap-2">
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-label="שם האייטם"
            placeholder="שם האייטם"
            className="rounded-xl bg-surface-2 px-3 py-2 text-sm font-bold outline-none"
          />
          <textarea
            value={details}
            onChange={(event) => setDetails(event.target.value)}
            aria-label="תיאור האייטם"
            placeholder="תיאור האייטם (מופיע למאשרים ובתדרוך)"
            className="min-h-24 rounded-xl bg-surface-2 px-3 py-2 text-sm outline-none"
          />
          <AudienceChipPicker
            values={audiences}
            onChange={setAudiences}
            options={audienceOptions}
          />
          <DovrutCheckboxGroup
            label="תחומים"
            options={domainOptions}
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

      <TitledPanel title="פרטים" tone="violet">
        <div className="grid gap-5 md:grid-cols-[minmax(0,11rem)_minmax(0,1fr)_minmax(0,11rem)]">
          <div className="space-y-4">
            <TagList
              title="קהלי יעד"
              values={shownAudiences}
              className="bg-violet-500/12 text-violet-800 dark:text-violet-200"
            />
            <TagList
              title="תחומים"
              values={shownDomains.map(domainLabel)}
              className="bg-amber-500/12 text-amber-900 dark:text-amber-100"
            />
          </div>
          <div className="min-w-0">
            <h3 className="text-xs font-bold text-text-secondary">תיאור האייטם</h3>
            <p className="mt-1.5 whitespace-pre-wrap break-words text-base leading-relaxed text-text-primary">
              {(isArticle ? concept.details : concept.draft_text || concept.details)?.trim() ||
                "אין עדיין תיאור"}
            </p>
            {concept.media_outlet || concept.interviewer ? (
              <p className="mt-3 text-sm text-text-secondary">
                {[
                  concept.media_outlet ? `מערכת: ${concept.media_outlet}` : "",
                  concept.interviewer ? `מראיין: ${concept.interviewer}` : "",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            ) : null}
            {concept.notes ? (
              <p className="mt-3 whitespace-pre-wrap break-words text-sm text-text-secondary">
                הערות: {concept.notes}
              </p>
            ) : null}
          </div>
          {isArticle ? (
            <TagList
              title="מרואיינים"
              values={concept.interviewees ?? []}
              className="bg-emerald-500/12 text-emerald-800 dark:text-emerald-200"
            />
          ) : null}
        </div>
      </TitledPanel>

      {isArticle ? (
        <TitledPanel title="ציר אישורים" tone="amber">
          <div className="grid gap-3 sm:grid-cols-3">
            {requiredSteps.map((step) => {
              const status = traffic?.[step] ?? "pending";
              const sent = status === "current" && concept.approval_dispatch_sent_at;
              return (
                <div
                  key={step}
                  className={`flex items-center gap-3 rounded-2xl px-4 py-3 ${APPROVAL_CARD[status]}`}
                >
                  {status === "approved" ? (
                    <CheckCircle2 size={26} aria-hidden />
                  ) : status === "rejected" ? (
                    <XCircle size={26} aria-hidden />
                  ) : (
                    <Clock size={26} aria-hidden />
                  )}
                  <div>
                    <p className="text-lg font-black leading-tight">
                      {APPROVAL_ROLE_SHORT_LABELS[step]}
                    </p>
                    <p className="text-sm font-semibold">
                      {status === "current"
                        ? sent
                          ? "נשלח וממתין לאישור"
                          : "טרם נשלח"
                        : trafficLightLabel(status)}
                    </p>
                  </div>
                </div>
              );
            })}
            {requiredSteps.length === 0 ? (
              <p className="text-sm text-text-secondary">האייטם לא דורש אישורי רבנות</p>
            ) : null}
          </div>
          {concept.last_approval_note ? (
            <p className="mt-3 rounded-xl bg-surface-2/70 px-3 py-2 text-sm text-text-secondary">
              הערת המאשר: {concept.last_approval_note}
            </p>
          ) : null}
          {concept.rejection_reason ? (
            <p className="mt-3 rounded-xl bg-rose-500/10 px-3 py-2 text-sm font-semibold text-rose-700 dark:text-rose-200">
              נדחה: {concept.rejection_reason}
            </p>
          ) : null}
          <div className={canEdit ? "mt-4 grid gap-3 sm:grid-cols-2" : "hidden"}>
            <button
              type="button"
              disabled={saving || !isWaitingForApprover(concept)}
              onClick={() => void openApprovalWhatsApp()}
              className="flex items-center gap-3 rounded-2xl bg-emerald-700 px-4 py-4 text-start text-white transition hover:brightness-110 disabled:opacity-40"
            >
              <WhatsAppIcon size={28} />
              <span className="flex-1 text-base font-extrabold leading-snug">
                שלח לאישור בוואטסאפ לרבנות
              </span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo-mador-omtz.png" alt="" className="h-10 w-10 object-contain" />
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void sendDucInquiry()}
              className="flex items-center gap-3 rounded-2xl bg-sky-800 px-4 py-4 text-start text-white transition hover:brightness-110 disabled:opacity-40"
            >
              <WhatsAppIcon size={28} />
              <span className="flex-1 text-base font-extrabold leading-snug">
                שלח תחקורים לדובר צה״ל
              </span>
              <span className="rounded-xl bg-white/20 px-2.5 py-1.5 text-sm font-black">דו״צ</span>
            </button>
          </div>
        </TitledPanel>
      ) : null}

      {isArticle ? (
        <TitledPanel title="ביצוע" tone="sky">
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setBriefingMode("view")}
              className="inline-flex items-center gap-2 rounded-2xl bg-sky-700 px-5 py-3 text-base font-extrabold text-white transition hover:brightness-110"
            >
              <Eye size={20} aria-hidden />
              ייצא תדרוך
            </button>
            <button
              type="button"
              onClick={() => setBriefingMode("send")}
              className="inline-flex items-center gap-2 rounded-2xl bg-emerald-700 px-5 py-3 text-base font-extrabold text-white transition hover:brightness-110"
            >
              <Send size={20} aria-hidden />
              שלח תדרוך
            </button>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <span className="text-base font-bold text-text-primary" id="briefed-label">
              המרואיינים תודרכו
            </span>
            <div role="group" aria-labelledby="briefed-label" className="flex rounded-2xl bg-surface-2 p-1">
              {[
                { value: false, label: "לא" },
                { value: true, label: "כן" },
              ].map((option) => (
                <button
                  key={option.label}
                  type="button"
                  aria-pressed={briefed === option.value}
                  disabled={saving || !canEdit || !canMarkBriefed || Boolean(concept.archived_at)}
                  onClick={() => {
                    if (briefed !== option.value) void setBriefed(option.value);
                  }}
                  className={`min-w-14 rounded-xl px-4 py-2 text-sm font-extrabold transition disabled:cursor-not-allowed ${
                    briefed === option.value
                      ? option.value
                        ? "bg-emerald-700 text-white"
                        : "bg-surface-1 text-text-primary shadow-sm"
                      : "text-text-secondary"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
            {!canMarkBriefed && !briefed ? (
              <span className="text-sm text-text-secondary">אפשר לסמן אחרי שכל האישורים התקבלו</span>
            ) : null}
          </div>
          {briefingSections.length === 0 ? (
            <p className="mt-3 text-sm text-text-secondary">
              אין עדיין מסרים לקהלים ולתחומים של האייטם.{" "}
              <Link href="/dovrut/audiences" className="font-bold text-accent-primary">
                למסך המסרים
              </Link>
            </p>
          ) : null}
        </TitledPanel>
      ) : null}

      <TitledPanel title={isArticle ? "פרסום וסגירה" : "פרסום"} tone="emerald">
        {concept.archived_at && concept.link ? (
          <a
            href={/^https?:\/\//i.test(concept.link) ? concept.link : `https://${concept.link}`}
            target="_blank"
            rel="noreferrer"
            dir="auto"
            className="mb-3 block break-all text-right text-base font-bold text-accent-primary hover:underline"
          >
            {concept.link}
          </a>
        ) : isArticle && canEdit ? (
          <input
            value={publishLink}
            onChange={(event) => setPublishLink(event.target.value)}
            aria-label="קישור לפרסום"
            placeholder="קישור לכתבה או לראיון שפורסם"
            className={`${fieldClass} mb-3`}
            dir="auto"
          />
        ) : null}
        {canEdit && !concept.archived_at ? (
        <button
          type="button"
          disabled={saving || (isArticle && !publishLink.trim())}
          onClick={() => void publishAndArchive()}
          className="inline-flex items-center gap-2 rounded-2xl bg-emerald-700 px-5 py-3 text-base font-extrabold text-white transition hover:brightness-110 disabled:opacity-40"
        >
          <CheckCircle2 size={20} aria-hidden />
          פורסם
        </button>
        ) : null}
        <p className="mt-2 text-sm text-text-secondary">
          {concept.archived_at ? "האייטם פורסם ונמצא בארכיון" : "האייטם ייסגר ויעבור לארכיון"}
        </p>
      </TitledPanel>

      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <button
          type="button"
          onClick={() => setShowActivity(true)}
          className="rounded-lg px-2 py-2 text-sm font-semibold text-text-secondary hover:underline"
        >
          היסטוריית פעילות{activity.length > 0 ? ` (${activity.length})` : ""}
        </button>
        {canEdit ? (
        <button
          type="button"
          onClick={() =>
            void dovrutFetch(`/api/dovrut/concepts/${conceptId}`, { method: "DELETE" })
              .then(() => {
                window.location.href = "/dovrut/recycle-bin";
              })
              .catch((error: Error) => setMessage(error.message))
          }
          className="rounded-lg px-2 py-2 text-sm font-semibold text-rose-700 hover:underline dark:text-rose-300"
        >
          מחק לסל מחזור
        </button>
        ) : null}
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

      {isArticle ? (
        <BriefingPrintSheet
          concept={concept}
          notes={concept.notes ?? ""}
          interviewees={concept.interviewees ?? []}
          sections={briefingSections}
        />
      ) : null}
      {briefingMode ? (
        <BriefingDialog
          mode={briefingMode}
          concept={concept}
          notes={concept.notes ?? ""}
          interviewees={concept.interviewees ?? []}
          sections={briefingSections}
          onClose={closeBriefing}
        />
      ) : null}
    </div>
  );
}

function TagList({
  title,
  values,
  className,
}: {
  title: string;
  values: string[];
  className: string;
}) {
  return (
    <div>
      <h3 className="text-xs font-bold text-text-secondary">{title}</h3>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {values.map((value) => (
          <span key={value} className={`rounded-full px-3 py-1 text-sm font-bold ${className}`}>
            {value}
          </span>
        ))}
        {values.length === 0 ? <span className="text-sm text-text-muted">לא נבחרו</span> : null}
      </div>
    </div>
  );
}
