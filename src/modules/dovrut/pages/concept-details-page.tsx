"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Eye, Pencil, Send } from "lucide-react";
import { useCallback, useEffect, useMemo, useState, useRef } from "react";
import type {
  DovrutActivityLog,
  DovrutConcept,
  DovrutInquirySubject,
  DovrutWorkStatus,
} from "@/modules/dovrut/types";
import { ApproverEmblem } from "@/modules/dovrut/components/approver-emblem";
import { ApprovalSteps } from "@/modules/dovrut/components/approval-steps";
import { ApproverPicker } from "@/modules/dovrut/components/approver-picker";
import { ChoiceButtons, SOCIAL_KIND_OPTIONS } from "@/modules/dovrut/components/choice-buttons";
import { SocialKindBadge } from "@/modules/dovrut/components/item-card";
import { SocialContent } from "@/modules/dovrut/components/social-content";
import { DovrutCheckboxGroup } from "@/modules/dovrut/components/checkbox-group";
import { BriefingDialog } from "@/modules/dovrut/components/briefing-dialog";
import { BriefingPrintSheet } from "@/modules/dovrut/components/briefing-print-sheet";
import { IntervieweePicker } from "@/modules/dovrut/components/interviewee-picker";
import { PublishAnywayDialog } from "@/modules/dovrut/components/publish-anyway-dialog";
import { TitledPanel } from "@/modules/dovrut/components/titled-panel";
import { WhatsAppIcon } from "@/modules/dovrut/components/whatsapp-icon";
import {
  WorkStatusTimeline,
  resolveConceptWorkStatus,
} from "@/modules/dovrut/components/work-status-timeline";
import { dovrutFetch, emitDovrutMutated } from "@/modules/dovrut/lib/dovrut-fetch";
import {
  DEFAULT_APPROVAL_FLAGS,
  WORK_STATUS_LABELS,
  workStationsOf,
} from "@/modules/dovrut/lib/approval-flows";
import {
  isWaitingForApprover,
  itemAudiences,
  itemDomains,
  itemStatusClass,
  itemStatusLabel,
  isVideoItem,
} from "@/modules/dovrut/lib/item-display";
import { notifyChildClosed } from "@/modules/dovrut/lib/parent-done";
import { copyText, needsPaste, openWhatsApp, PASTE_HINT } from "@/modules/dovrut/lib/open-whatsapp";
import { fieldClass, secondaryButtonClass } from "@/modules/dovrut/lib/ui";
import { domainLabel, messagesForItem } from "@/modules/dovrut/lib/item-messages";
import { useMessageGroups } from "@/modules/dovrut/lib/use-message-groups";
import { useDovrutPermissions } from "@/modules/dovrut/lib/use-dovrut-permissions";
import {
  approverName,
  getMissingApprovals,
  getRequiredApprovalSteps,
  isRejected,
  PUBLISHED_WITHOUT_APPROVAL,
} from "@/modules/dovrut/lib/approval-traffic-light";

const ACTION_BUTTON =
  "flex w-full items-center gap-3 rounded-2xl px-4 py-3.5 text-start text-base font-extrabold leading-snug text-white transition hover:brightness-110 disabled:opacity-40";

function formatWhen(iso: string | null | undefined): string {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleString("he-IL");
  } catch {
    return iso;
  }
}

export function DovrutConceptDetailsPage({ conceptId }: { conceptId: string }) {
  const router = useRouter();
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
  const [approvers, setApprovers] = useState(DEFAULT_APPROVAL_FLAGS);
  const [socialKind, setSocialKind] = useState<"text" | "video">("text");
  const [linkedTaskId, setLinkedTaskId] = useState("");
  const [draftText, setDraftText] = useState("");
  const savedText = useRef("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [showActivity, setShowActivity] = useState(false);
  const [briefingMode, setBriefingMode] = useState<"view" | "send" | null>(null);
  const closeBriefing = useCallback(() => setBriefingMode(null), []);
  const [editing, setEditing] = useState(false);
  const [publishAnyway, setPublishAnyway] = useState(false);
  const closePublishAnyway = useCallback(() => setPublishAnyway(false), []);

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
    setApprovers({
      requires_chief_rabbi: Boolean(next?.requires_chief_rabbi),
      requires_deputy_commander: Boolean(next?.requires_deputy_commander),
      requires_branch_head: Boolean(next?.requires_branch_head),
    });
    setSocialKind(next && isVideoItem(next) ? "video" : "text");
    setLinkedTaskId(next?.linked_task_id ?? "");
    // The post is saved with its own button: what was typed and not saved yet stays.
    const previousText = savedText.current;
    savedText.current = next?.draft_text ?? "";
    setDraftText((current) => (current === previousText ? savedText.current : current));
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
        ...approvers,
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
        // Only when it changed: a new kind asks for a new approval.
        if (socialKind !== (concept && isVideoItem(concept) ? "video" : "text")) {
          body.content_type = socialKind;
        }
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
    } catch (error) {
      setConcept(previous);
      setMessage(error instanceof Error ? error.message : "עדכון סטטוס נכשל");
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
      savedText.current = data.concept.draft_text ?? "";
      setLink(data.concept.link ?? "");
      setMessage(done);
      emitDovrutMutated();
      return true;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "העדכון נכשל");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const setBriefed = (done: boolean) =>
    update(
      { mark_briefing_done: done },
      done ? "סומן שהמרואיינים תודרכו. האייטם ממתין לפרסום." : "סימון התדרוך בוטל",
    );

  const publishAndArchive = async (withoutApprovalsNote?: string) => {
    const published = await update(
      { publish: { link: publishLink.trim() || null, withoutApprovalsNote } },
      "האייטם פורסם ועבר לארכיון",
    );
    setPublishAnyway(false);
    // Also when it failed: the approvals may have changed since the page was opened.
    await load(false).catch(() => undefined);
    if (published) notifyChildClosed("project", concept?.project_id);
  };

  const saveText = () => update({ draft_text: draftText }, "התוכן נשמר");

  const deleteItem = async () => {
    if (!window.confirm("להעביר את האייטם לסל המחזור?")) return;
    try {
      await dovrutFetch(`/api/dovrut/concepts/${conceptId}`, { method: "DELETE" });
      emitDovrutMutated();
      notifyChildClosed("project", concept?.project_id);
      router.push("/dovrut/items");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "מחיקה נכשלה");
    }
  };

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

  const openApprovalWhatsApp = async () => {
    // What is on the screen is what the spokesperson should see.
    const unsaved =
      concept?.type === "social_media" &&
      !isVideoItem(concept) &&
      draftText.trim() !== (concept.draft_text ?? "").trim();
    if (unsaved && !(await saveText())) return;
    await sendWhatsApp(
      "/api/dovrut/approvals/send",
      { conceptIds: [conceptId] },
      approverName(concept?.approval_status),
    );
  };

  const sendDucInquiry = () =>
    sendWhatsApp(`/api/dovrut/concepts/${conceptId}/duc-inquiry`, {}, "דו״צ");

  if (!concept) {
    return <div className="p-6 text-sm text-text-muted">{message || "טוען אייטם…"}</div>;
  }

  const currentWork = resolveConceptWorkStatus(concept);
  const isArticle = concept.type === "article_interview";
  const requiredSteps = getRequiredApprovalSteps(concept);
  const awaiting = isWaitingForApprover(concept);
  const socialApproved = isArticle || concept.approval_status === "approved";
  const missingApprovals = isArticle ? getMissingApprovals(concept) : [];
  const publishedWithout = concept.archived_at
    ? activity.find((row) => row.field_changed === PUBLISHED_WITHOUT_APPROVAL)
    : undefined;
  const briefed = Boolean(concept.briefing_done_at);
  const canMarkBriefed = currentWork === "production" || currentWork === "waiting_publish";
  const shownAudiences = itemAudiences(concept);
  const shownDomains = itemDomains(concept);
  // Without required approvals the next station after planning is ביצוע.
  const stations = workStationsOf(concept.type).filter(
    (status) =>
      status !== "waiting_approvals" || currentWork === status || requiredSteps.length > 0,
  );
  const nextStatus = stations[stations.indexOf(currentWork) + 1];

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-3 py-4 sm:px-6 sm:py-6">
      <div className="print:hidden">
        <div className="mt-2 flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="break-words text-2xl font-black leading-tight text-text-primary sm:text-3xl">
              {concept.name}
              <SocialKindBadge item={concept} />
            </h1>
            <p className="mt-1 text-sm text-text-secondary">
              {concept.project_name || "ללא פרויקט"}
              {concept.is_draft ? " · טיוטה" : ""}
              {concept.intake_source ? ` · הגיע מ${concept.intake_source}` : ""}
              {concept.archived_at ? ` · בארכיון מאז ${formatWhen(concept.archived_at)}` : ""}
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-2">
            <span
              className={`rounded-full px-3 py-1.5 text-sm font-extrabold ${itemStatusClass(concept)}`}
            >
              {itemStatusLabel(concept)}
            </span>
            {canEdit && concept.is_draft ? (
              <button
                type="button"
                disabled={saving}
                onClick={() => void update({ is_draft: false }, "האייטם יצא מטיוטה ומופיע עכשיו בכל המסכים")}
                className={secondaryButtonClass}
              >
                {concept.intake_source ? "קבל אייטם" : "הוצא מטיוטה"}
              </button>
            ) : null}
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
          className="sticky top-20 z-20 rounded-2xl bg-surface-1 px-4 py-3 text-sm font-bold text-accent-primary shadow-lg ring-1 ring-black/5 dark:ring-white/10 print:hidden"
        >
          {message}
        </p>
      ) : null}

      {concept.intake_source && concept.submitter_name ? (
        <p className="rounded-2xl bg-sky-500/12 px-4 py-3 text-sm font-semibold text-sky-950 dark:text-sky-100 print:hidden">
          <strong>
            נשלח על ידי {concept.submitter_name} ({concept.intake_source})
          </strong>
          {concept.submitter_phone ? (
            <>
              {" · "}
              <a href={`tel:${concept.submitter_phone}`} dir="ltr" className="font-bold underline">
                {concept.submitter_phone}
              </a>
            </>
          ) : null}
          {concept.is_draft && canEdit
            ? ". משלימים ב״עריכה״ קהל יעד, תחום ומאשרים, ואז לוחצים ״קבל אייטם״."
            : null}
        </p>
      ) : null}

      <section
        aria-label="ציר האייטם"
        className="dashboard-glass rounded-3xl p-4 print:hidden sm:p-5"
      >
        <WorkStatusTimeline
          currentStatus={currentWork}
          type={concept.type}
          disabled={saving || Boolean(concept.archived_at)}
          readOnly={!canEdit}
          onStatusChange={(status) => void setWorkStatus(status)}
        />
        {canEdit && socialApproved && nextStatus && currentWork !== "approved" && !concept.archived_at ? (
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
            placeholder="תיאור האייטם (מופיע למאשרים)"
            className="min-h-24 rounded-xl bg-surface-2 px-3 py-2 text-sm outline-none"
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
              <ApproverPicker value={approvers} onChange={setApprovers} />
            </>
          ) : (
            <ChoiceButtons
              label="סוג התוכן"
              options={SOCIAL_KIND_OPTIONS}
              value={socialKind}
              onChange={setSocialKind}
            />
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
              {concept.details?.trim() ||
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

      {isArticle ? null : (
        <TitledPanel title="תוכן" tone="violet">
          <SocialContent
            concept={concept}
            text={draftText}
            onTextChange={setDraftText}
            onSaveText={() => void saveText()}
            onConceptChange={setConcept}
            canEdit={canEdit}
            saving={saving}
          />
        </TitledPanel>
      )}

      <TitledPanel title={isArticle ? "ציר אישורים" : "אישור דו״צ"} tone="amber">
        <div className="grid items-center gap-4 md:grid-cols-[minmax(0,1fr)_18rem]">
          <div className="min-w-0">
            <ApprovalSteps item={concept} />
            {concept.last_approval_note ? (
              <p className="mt-3 rounded-xl bg-surface-2/70 px-3 py-2 text-sm text-text-secondary">
                הערת המאשר: {concept.last_approval_note}
              </p>
            ) : null}
            {concept.rejection_reason ? (
              <p className="mt-3 rounded-xl bg-rose-500/10 px-3 py-2 text-sm font-semibold text-rose-700 dark:text-rose-200">
                נדחה על ידי {approverName(concept.rejected_at_step)}: {concept.rejection_reason}
              </p>
            ) : null}
          </div>
          <div className={canEdit ? "grid gap-3" : "hidden"}>
            <button
              type="button"
              disabled={saving || !awaiting}
              onClick={() => void openApprovalWhatsApp()}
              className={`${ACTION_BUTTON} bg-emerald-700`}
            >
              <WhatsAppIcon size={26} />
              <span className="flex-1">
                {!awaiting
                  ? requiredSteps.length === 0
                    ? "לא נדרש אישור"
                    : missingApprovals.length > 0
                      ? "פורסם בלי כל האישורים"
                      : "כל האישורים התקבלו"
                  : isRejected(concept) || concept.approval_dispatch_sent_at
                    ? `שלח שוב ל${approverName(concept.approval_status)}`
                    : `שלח אישור ל${approverName(concept.approval_status)}`}
              </span>
              <ApproverEmblem
                step={isArticle ? "waiting_chief_rabbi" : "waiting_spokesperson_officer"}
              />
            </button>
            {isArticle ? (
              <button
                type="button"
                disabled={saving}
                onClick={() => void sendDucInquiry()}
                className={`${ACTION_BUTTON} bg-sky-800`}
              >
                <WhatsAppIcon size={26} />
                <span className="flex-1">שלח תחקורים לדו״צ</span>
                <ApproverEmblem step="waiting_spokesperson_officer" />
              </button>
            ) : null}
          </div>
        </div>
      </TitledPanel>

      {isArticle ? (
        <TitledPanel title="ביצוע" tone="sky">
          <div className="grid items-center gap-4 md:grid-cols-[minmax(0,1fr)_18rem]">
          <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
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
          </div>
          <div className="grid gap-3">
            <button
              type="button"
              onClick={() => setBriefingMode("view")}
              className={`${ACTION_BUTTON} bg-sky-800`}
            >
              <Eye size={26} aria-hidden />
              ייצא תדרוך
            </button>
            <button
              type="button"
              onClick={() => setBriefingMode("send")}
              className={`${ACTION_BUTTON} bg-emerald-700`}
            >
              <Send size={26} aria-hidden />
              שלח תדרוך
            </button>
          </div>
          </div>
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
          disabled={saving || !socialApproved || (isArticle && !publishLink.trim())}
          onClick={() =>
            missingApprovals.length > 0 ? setPublishAnyway(true) : void publishAndArchive()
          }
          className="inline-flex items-center gap-2 rounded-2xl bg-emerald-700 px-5 py-3 text-base font-extrabold text-white transition hover:brightness-110 disabled:opacity-40"
        >
          <CheckCircle2 size={20} aria-hidden />
          פורסם
        </button>
        ) : null}
        {publishedWithout ? (
          <p className="mt-3 break-words rounded-xl bg-amber-500/15 px-3 py-2 text-sm font-semibold text-amber-900 dark:text-amber-100">
            {publishedWithout.details}
          </p>
        ) : null}
        {!concept.archived_at && missingApprovals.length > 0 ? (
          <p className="mt-3 text-sm font-bold text-amber-800 dark:text-amber-200">
            עדיין חסר אישור של {missingApprovals.map(({ step }) => approverName(step)).join(", ")}
          </p>
        ) : null}
        <p className="mt-2 text-sm text-text-secondary">
          {concept.archived_at ? "האייטם פורסם ונמצא בארכיון"
            : socialApproved
              ? "האייטם ייסגר ויעבור לארכיון"
              : "אפשר לפרסם רק אחרי אישור דו״צ"}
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
          onClick={() => void deleteItem()}
          className="rounded-lg px-2 py-2 text-sm font-semibold text-rose-700 hover:underline dark:text-rose-300"
        >
          מחיקת האייטם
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
                    {row.field_changed && row.field_changed !== PUBLISHED_WITHOUT_APPROVAL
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
          interviewees={concept.interviewees ?? []}
          sections={briefingSections}
        />
      ) : null}
      {publishAnyway ? (
        <PublishAnywayDialog
          concept={concept}
          busy={saving}
          onConfirm={(note) => void publishAndArchive(note)}
          onClose={closePublishAnyway}
        />
      ) : null}
      {briefingMode ? (
        <BriefingDialog
          mode={briefingMode}
          concept={concept}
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
