"use client";

import { useCallback, useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import {
  AlertTriangle,
  Activity,
  Check,
  ClipboardList,
  FileUp,
  FolderOpen,
  GraduationCap,
  Info,
  Loader2,
  Route,
  Upload,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import {
  CaseSectionHead,
  caseCardClass,
  type CaseTone,
} from "@/modules/agam/components/case-file-kit";
import { CandidateNotificationsPrompt } from "@/modules/agam/components/candidate-notifications-prompt";
import { AgamTimelineStrip } from "@/modules/agam/components/timeline-strip";
import { Bahad1ChecklistFolderList } from "@/modules/agam/components/bahad1-checklist-folder";
import { BAHAD1_CHECKLIST_FOLDER } from "@/modules/agam/lib/bahad1-checklist";
import { CandidateFeedbackInline } from "@/modules/agam/components/candidate-feedback";
import { Modal } from "@/components/ui/modal";
import { EXAM_GROUPS, ExamsBoard, type ExamGroup } from "@/modules/agam/components/test-results-cards";
import { CandidateKnowledgeExams } from "@/modules/agam/components/candidate-knowledge-exams";
import { THRESHOLD_TESTS } from "@/modules/agam/lib/stages";
import { agamFetch } from "@/modules/agam/lib/agam-fetch";
import {
  ACCEPTED_FILE_TYPES,
  MAX_UPLOAD_BYTES_WITHOUT_BLOB,
  SPORTS_RESULTS_DOC_TYPE,
  formatFileSize,
} from "@/modules/agam/lib/document-types";
import { formatAgamDate } from "@/modules/agam/lib/date-format";
import { primaryButtonClass, secondaryButtonClass } from "@/modules/agam/lib/ui";
import type { CandidateMePayload } from "@/modules/agam/services/candidate-me.service";

const SPORTS_IMAGE_ACCEPT = ".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp";

const DOCS_GUIDE_IMAGE = "/docs/required-documents-guide.png";
const DOCS_GUIDE_PDF = "/docs/required-documents-guide.pdf";

type IconType = ComponentType<{ size?: number; className?: string }>;

function PassPill({ value }: { value: boolean | null | undefined }) {
  if (value == null) {
    return <span className="text-2xs font-semibold text-text-muted">טרם נקבע</span>;
  }
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-2xs font-bold ${
        value
          ? "border-emerald-700/40 text-tone-success-ink dark:border-emerald-400/40"
          : "border-rose-700/40 text-tone-danger-ink dark:border-rose-400/40"
      }`}
    >
      {value ? "עבר" : "לא עבר"}
    </span>
  );
}

function ScoreValue({ value }: { value: number | string | null | undefined }) {
  if (value == null || value === "") return <span className="text-text-muted">—</span>;
  return (
    <span className="font-extrabold tabular-nums text-text-primary" dir="ltr">
      {value}
    </span>
  );
}

function FieldChip({
  label,
  value,
  wide = false,
  ltr = false,
}: {
  label: string;
  value: ReactNode;
  wide?: boolean;
  ltr?: boolean;
}) {
  return (
    <div className={`rounded-lg bg-surface-2/80 px-3 py-2.5 ${wide ? "col-span-full" : ""}`}>
      <p className="text-2xs font-semibold text-text-muted">{label}</p>
      <p className="mt-0.5 break-words text-sm font-extrabold text-text-primary" dir={ltr ? "ltr" : undefined}>
        {value || "—"}
      </p>
    </div>
  );
}

function FileAccordion({
  id,
  icon,
  title,
  tone,
  iconTone,
  badge,
  defaultOpen = false,
  children,
}: {
  id?: string;
  icon: IconType;
  title: string;
  tone: CaseTone;
  iconTone?: CaseTone;
  badge?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  // A route stage links here (e.g. #me-documents): open the section and bring it into view.
  useEffect(() => {
    if (!id) return;
    const sync = () => {
      if (window.location.hash !== `#${id}`) return;
      setOpen(true);
      window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [id]);
  return (
    <section id={id} className={`${caseCardClass} scroll-mt-24`}>
      <CaseSectionHead
        icon={icon}
        title={title}
        tone={tone}
        iconTone={iconTone}
        open={open}
        onToggle={() => setOpen((current) => !current)}
        action={badge}
      />
      {open ? <div className="px-3.5 py-3.5 sm:px-4">{children}</div> : null}
    </section>
  );
}

/** The candidate ticks what he has done. Only items open for his cycle right now are listed. */
function Bahad1ChecklistTicks({ items }: { items: CandidateMePayload["checklist"] }) {
  const [done, setDone] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(items.map((item) => [item.id, item.done])),
  );
  if (items.length === 0) return null;
  const toggle = (id: string) => {
    const next = !done[id];
    setDone((current) => ({ ...current, [id]: next }));
    void agamFetch("/api/agam/me/checklist", { method: "PATCH", body: JSON.stringify({ itemId: id, done: next }) }).catch(() => {
      setDone((current) => ({ ...current, [id]: !next }));
      toast.error("השמירה נכשלה");
    });
  };
  return (
    <ul className="mb-4 space-y-1.5" aria-label="צ׳ק ליסט">
      {items.map((item) => (
        <li key={item.id}>
          <label className="flex cursor-pointer items-center gap-3 rounded-lg bg-surface-2/60 px-3 py-2.5 text-sm font-semibold text-text-primary">
            <input
              type="checkbox"
              className="h-4 w-4 shrink-0 accent-[var(--accent-primary)]"
              checked={Boolean(done[item.id])}
              onChange={() => toggle(item.id)}
            />
            <span className={done[item.id] ? "text-text-muted line-through" : ""}>{item.label}</span>
          </label>
        </li>
      ))}
    </ul>
  );
}

/** Extra documents the candidate names himself are stored under this type. */
const EXTRA_DOC_TYPE = "מסמך אחר";

function EmptyHint({ text }: { text: string }) {
  return <p className="py-2 text-center text-sm font-semibold text-text-muted">{text}</p>;
}

export function AgamCandidateMePage() {
  const [payload, setPayload] = useState<CandidateMePayload | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [extraTitle, setExtraTitle] = useState("");
  const [docsGuideOpen, setDocsGuideOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const sportsInputRef = useRef<HTMLInputElement>(null);
  const pendingTypeRef = useRef<string>("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await agamFetch<CandidateMePayload>("/api/agam/me");
      setPayload(data);
    } catch (loadError) {
      setPayload(null);
      setError(loadError instanceof Error ? loadError.message : "טעינה נכשלה");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const upload = async (documentType: string, file: File, successMessage = "המסמך הועלה") => {
    if (file.size > MAX_UPLOAD_BYTES_WITHOUT_BLOB) {
      toast.error(`הקובץ גדול מדי (${formatFileSize(file.size)}) — עד 4MB`);
      return;
    }
    if (documentType === SPORTS_RESULTS_DOC_TYPE) {
      const ext = file.name.includes(".") ? file.name.split(".").pop()?.toLowerCase() : "";
      if (!["jpg", "jpeg", "png", "webp"].includes(ext ?? "") && !file.type.startsWith("image/")) {
        toast.error("יש להעלות תמונה בלבד (JPG / PNG)");
        return;
      }
    }
    setUploadingKey(documentType);
    try {
      const form = new FormData();
      form.set("documentType", documentType);
      if (documentType === EXTRA_DOC_TYPE && extraTitle.trim()) form.set("title", extraTitle.trim());
      form.set("file", file);
      const response = await fetch("/api/agam/me/documents", { method: "POST", body: form });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        documents?: CandidateMePayload["documents"];
      };
      if (!response.ok) {
        const fallback =
          response.status === 403
            ? "אין הרשאה להעלאה — התחברו עם המייל מהשאלון"
            : response.status === 413
              ? "הקובץ גדול מדי — עד 4MB"
              : "העלאה נכשלה";
        throw new Error(data.error || fallback);
      }
      await load();
      if (documentType === EXTRA_DOC_TYPE) setExtraTitle("");
      toast.success(successMessage);
    } catch (uploadError) {
      toast.error(uploadError instanceof Error ? uploadError.message : "העלאה נכשלה");
    } finally {
      setUploadingKey(null);
    }
  };

  const pickFile = (documentType: string) => {
    pendingTypeRef.current = documentType;
    fileInputRef.current?.click();
  };

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center gap-2 text-sm text-text-muted">
        <Loader2 size={16} className="animate-spin" />
        טוען את התיק האישי…
      </div>
    );
  }

  if (error || !payload) {
    return (
      <div className={`${caseCardClass} px-5 py-8 text-center`}>
        <h1 className="ds-title text-2xl font-extrabold leading-tight tracking-tight text-text-primary sm:text-3xl">אין תיק מקושר</h1>
        <p className="mt-2 text-sm leading-relaxed text-text-secondary">
          {error || "לא נמצא תיק מועמד לחשבון זה. התחברו עם אותו מייל Google שנרשמתם בשאלון המקדים."}
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <a href="/agam/login" className={primaryButtonClass}>
            כניסה עם חשבון אחר
          </a>
          <button type="button" className={secondaryButtonClass} onClick={() => void load()}>
            נסו שוב
          </button>
        </div>
      </div>
    );
  }

  const { candidate, stages, personalDetails, scores, sportsResults, documents } = payload;
  const requiredDone = documents.required.filter((row) => row.uploaded).length;
  const hasScoreDetails =
    scores.smach.length > 0 ||
    payload.feedback.prepDay.length > 0 ||
    payload.feedback.selectionDay.evaluations.length + payload.feedback.selectionDay.interviews.length > 0;
  const testsByKey = new Map(scores.tests.map((test) => [test.key, test]));
  const examGroups: ExamGroup[] = EXAM_GROUPS.map((group) => ({
    id: group.id,
    title: group.title,
    icon: group.icon,
    columns: group.columns.map((column) => ({
      label: column.label,
      cells: THRESHOLD_TESTS.filter((test) => test.family === column.family).map((test) => ({
        key: test.key,
        inputType: test.inputType,
        value: testsByKey.get(test.key)?.value ?? null,
        pass: testsByKey.get(test.key)?.pass ?? null,
      })),
    })),
  }));
  const sportsUploading = uploadingKey === SPORTS_RESULTS_DOC_TYPE;

  return (
    <div className="flex w-full flex-col gap-3 pb-6 sm:gap-3.5">
      <CandidateNotificationsPrompt />
      <input
        ref={fileInputRef}
        type="file"
        accept={ACCEPTED_FILE_TYPES}
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (!file || !pendingTypeRef.current) return;
          void upload(pendingTypeRef.current, file);
        }}
      />
      <input
        ref={sportsInputRef}
        type="file"
        accept={SPORTS_IMAGE_ACCEPT}
        capture="environment"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (!file) return;
          void upload(SPORTS_RESULTS_DOC_TYPE, file, "תמונת תוצאות הספורט הועלתה");
        }}
      />

      <section className={`${caseCardClass} px-4 py-4 sm:px-5`}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="ds-title truncate text-2xl font-extrabold leading-tight tracking-tight text-text-primary sm:text-3xl">
              {candidate.full_name}
            </h1>
            <p className="mt-1 text-sm font-semibold text-text-secondary">
              {[candidate.cycle_name, candidate.personal_number].filter(Boolean).join(" · ") || "תיק מועמד"}
            </p>
            {candidate.email ? (
              <p className="mt-1 truncate text-xs font-medium text-text-muted" dir="ltr">
                {candidate.email}
              </p>
            ) : null}
          </div>
          <span className="shrink-0 rounded-md border border-border-weak/70 bg-surface-2/60 px-2.5 py-1 text-xs font-bold text-text-primary">
            {candidate.status_label}
          </span>
        </div>

        <div className="mt-4">
          <div className="mb-2 flex items-center gap-1.5 text-2xs font-extrabold text-text-muted">
            <Route size={12} />
            מסלול המיון
          </div>
          <ol className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {stages.map((stage) => (
              <li key={stage.key}>
                <a
                href={stage.key === "documents" ? "#me-documents" : "#me-scores"}
                className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-sm transition hover:border-text-primary/40 ${
                  stage.state === "current"
                    ? "border-text-primary/50 bg-surface-2/70 font-extrabold text-text-primary"
                    : stage.state === "done"
                      ? "border-border-weak/60 font-bold text-text-primary"
                      : "border-border-weak/40 font-semibold text-text-muted"
                }`}
              >
                <span className="truncate">{stage.name}</span>
                <span className="flex shrink-0 items-center gap-1 text-2xs font-semibold text-text-muted">
                  {stage.state === "done" ? <Check size={12} strokeWidth={3} className="text-tone-success-ink" /> : null}
                  {stage.state === "done" ? "הושלם" : stage.state === "current" ? "נוכחי" : "ממתין"}
                </span>
                </a>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {payload.gaps.length > 0 ? (
        <section className="rounded-card border border-tone-warning/40 bg-tone-warning/10 px-4 py-3.5" aria-label="פערים">
          <p className="mb-2 flex items-center gap-1.5 text-sm font-extrabold text-tone-warning-ink">
            <AlertTriangle size={15} />
            פערים שעוד צריך לסגור
          </p>
          <ul className="flex flex-wrap gap-1.5">
            {payload.gaps.map((gap) => (
              <li key={gap} className="rounded-full bg-surface-1/80 px-2.5 py-1 text-xs font-bold text-text-primary">
                {gap}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {payload.timeline.events.length > 0 ? (
        <AgamTimelineStrip events={payload.timeline.events} cycle={payload.timeline.cycle} />
      ) : null}


      <FileAccordion
        icon={UserRound}
        title="פרטים אישיים"
        tone="slate"
        iconTone="sky"
        badge={
          <span className="rounded-md bg-surface-1/80 px-1.5 py-0.5 text-2xs font-bold tabular-nums text-text-muted">
            {personalDetails.reduce((sum, section) => sum + section.fields.length, 0)}
          </span>
        }
      >
        {personalDetails.length === 0 ? (
          <EmptyHint text="אין פרטים להצגה." />
        ) : (
          <div className="space-y-4">
            {personalDetails.map((section) => (
              <div key={section.section}>
                <p className="mb-2 text-2xs font-extrabold tracking-wide text-text-muted">{section.section}</p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {section.fields.map((field) => (
                    <FieldChip
                      key={field.key}
                      label={field.label}
                      value={field.value}
                      wide={field.key === "phone" || section.fields.length === 1}
                      ltr={field.key.includes("email") || field.key.includes("phone")}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </FileAccordion>


      <CandidateKnowledgeExams initialExams={payload.knowledgeExams} />

      <ExamsBoard groups={examGroups} defaultOpen={false} />

      <FileAccordion
        id="me-scores"
        icon={GraduationCap}
        title="ציונים והערכות"
        tone="slate"
        iconTone="violet"
        badge={
          <span className="rounded-md bg-surface-1/80 px-1.5 py-0.5 text-2xs font-bold tabular-nums text-text-muted">
            {sportsResults.length > 0 ? `${sportsResults.length} תמונות` : "ספורט"}
          </span>
        }
      >
        <div className="space-y-4">
          {!hasScoreDetails ? <EmptyHint text="עדיין אין הערכות בתיק." /> : null}
          <CandidateFeedbackInline feedback={payload.feedback} />

          {scores.smach.length > 0 ? (
            <div className="space-y-2">
              <p className="text-2xs font-extrabold text-text-muted">סמ״ח</p>
              {scores.smach.map((row, index) => (
                <div key={`smach-${index}`} className="space-y-2 rounded-lg bg-surface-2/70 px-3 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-extrabold text-text-primary">{row.evaluator_name ?? "מעריך"}</span>
                    <PassPill value={row.passed} />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <FieldChip label="ציון ממוצע" value={<ScoreValue value={row.weighted_score} />} />
                    <FieldChip label="המלצה" value={row.decision ?? "—"} />
                  </div>
                  {row.professional.some((item) => item.value != null) ? (
                    <ul className="space-y-1.5 border-t border-border-weak/40 pt-2">
                      {row.professional
                        .filter((item) => item.value != null)
                        .map((item) => (
                          <li key={item.key} className="flex items-center justify-between gap-2 text-xs">
                            <span className="min-w-0 flex-1 font-semibold text-text-muted">{item.label}</span>
                            <ScoreValue value={item.value} />
                          </li>
                        ))}
                    </ul>
                  ) : null}
                </div>
              ))}
            </div>
          ) : null}

          <div className="rounded-lg border border-border-weak/60 bg-surface-2/40 px-3 py-3">
            <p className="mb-1 flex items-center gap-1.5 text-2xs font-extrabold text-text-primary">
              <Activity size={13} />
              תמונות תוצאות ספורט
            </p>
            <p className="mb-3 text-2xs leading-relaxed text-text-secondary">
              העלו צילום של תוצאות הריצה / שכיבות סמיכה. המנהל יראה אותן בתיק.
            </p>
            {sportsResults.length > 0 ? (
              <div className="mb-3 grid grid-cols-2 gap-2">
                {sportsResults.map((item) => (
                  <a
                    key={item.id}
                    href={item.href}
                    target="_blank"
                    rel="noreferrer"
                    className="overflow-hidden rounded-lg bg-surface-1 shadow-sm"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={item.href} alt={item.name} className="aspect-[3/4] w-full object-cover" />
                    <p className="truncate px-2 py-1.5 text-2xs font-semibold text-text-muted">
                      {formatAgamDate(item.created_at)}
                    </p>
                  </a>
                ))}
              </div>
            ) : null}
            <button
              type="button"
              className={`${primaryButtonClass} w-full`}
              disabled={sportsUploading}
              onClick={() => sportsInputRef.current?.click()}
            >
              {sportsUploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
              {sportsResults.length > 0 ? "הוספת תמונה נוספת" : "העלאת תמונת תוצאות"}
            </button>
          </div>
        </div>
      </FileAccordion>

      <FileAccordion
        id="me-documents"
        icon={FileUp}
        title="מסמכים"
        tone="slate"
        iconTone="amber"
        badge={
          <span className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setDocsGuideOpen(true)}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-text-secondary transition hover:bg-surface-1 hover:text-text-primary"
              title="הסבר על המסמכים הנדרשים"
              aria-label="הסבר על המסמכים הנדרשים"
            >
              <Info size={15} strokeWidth={2.5} />
            </button>
            <span className="rounded-md bg-surface-1/80 px-1.5 py-0.5 text-2xs font-bold tabular-nums text-text-muted">
              {requiredDone}/{documents.required.length}
            </span>
          </span>
        }
      >
        <p className="mb-3 text-xs leading-relaxed text-text-secondary">
          העלו את המסמכים הנדרשים. קבצים עד 4MB · PDF, Word, Excel או תמונה.
        </p>

        <ul className="grid grid-cols-2 gap-2.5">
          {documents.required.map((doc) => (
            <li key={doc.key} className="flex flex-col justify-between rounded-lg bg-surface-2/70 px-3 py-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-text-primary">{doc.type}</p>
                  <p className="mt-0.5 text-2xs text-text-muted">{doc.reason}</p>
                  {doc.documentName ? (
                    <p className="mt-1 truncate text-xs font-semibold text-text-secondary">{doc.documentName}</p>
                  ) : null}
                </div>
                {doc.approved ? (
                  <span className="inline-flex shrink-0 items-center gap-1 text-2xs font-extrabold text-tone-success-ink">
                    <Check size={12} strokeWidth={3} />
                    אושר
                  </span>
                ) : doc.uploaded ? (
                  <span className="shrink-0 text-2xs font-bold text-tone-warning-ink">ממתין לאישור</span>
                ) : (
                  <span className="shrink-0 text-2xs font-bold text-text-muted">חסר</span>
                )}
              </div>
              <button
                type="button"
                className={`${secondaryButtonClass} mt-3 w-full`}
                disabled={uploadingKey === doc.type}
                onClick={() => pickFile(doc.type)}
              >
                {uploadingKey === doc.type ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                {doc.uploaded ? "החלפת קובץ" : "העלאת מסמך"}
              </button>
            </li>
          ))}
        </ul>

        <div className="mt-4 rounded-lg bg-surface-2/50 px-3 py-3">
          <p className="mb-2 flex items-center gap-1.5 text-xs font-extrabold text-text-primary">
            <ClipboardList size={13} />
            מסמך נוסף
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              className="ui-field h-11 w-full flex-1 rounded-lg bg-surface-1 px-3 text-sm font-semibold text-text-primary outline-none"
              value={extraTitle}
              maxLength={120}
              placeholder="שם / תיאור המסמך"
              onChange={(event) => setExtraTitle(event.target.value)}
            />
            <button
              type="button"
              className={`${primaryButtonClass} h-11 w-full sm:w-auto`}
              disabled={uploadingKey === EXTRA_DOC_TYPE || !extraTitle.trim()}
              onClick={() => pickFile(EXTRA_DOC_TYPE)}
            >
              {uploadingKey === EXTRA_DOC_TYPE ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
              העלאה
            </button>
          </div>
        </div>

        {documents.uploaded.length > 0 ? (
          <div className="mt-4">
            <p className="mb-2 text-2xs font-extrabold text-text-muted">כל המסמכים שהועלו</p>
            <ul className="space-y-1.5">
              {documents.uploaded.map((doc) => (
                <li
                  key={doc.id}
                  className="flex items-center justify-between gap-2 rounded-lg bg-surface-2/50 px-3 py-2 text-xs"
                >
                  <span className="min-w-0 truncate font-semibold text-text-primary">
                    {doc.document_type ?? "מסמך"} · {doc.name}
                  </span>
                  <span className="shrink-0 text-text-muted">
                    {formatAgamDate(doc.created_at)}
                    {doc.approved ? " · אושר" : ""}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </FileAccordion>

      <FileAccordion
        icon={FolderOpen}
        title={BAHAD1_CHECKLIST_FOLDER.title}
        tone="slate"
        iconTone="rose"
        badge={
          payload.checklist.length > 0 ? (
            <span className="rounded-md bg-surface-1/80 px-1.5 py-0.5 text-2xs font-bold tabular-nums text-text-muted">
              {payload.checklist.filter((item) => item.done).length}/{payload.checklist.length}
            </span>
          ) : undefined
        }
      >
        <Bahad1ChecklistTicks items={payload.checklist} />
        <Bahad1ChecklistFolderList />
      </FileAccordion>

      <Modal
        open={docsGuideOpen}
        onClose={() => setDocsGuideOpen(false)}
        title="הסבר מסמכים נדרשים"
        subtitle="לחצו להגדלה או לפתיחת הקובץ המלא"
        size="lg"
      >
        <div className="space-y-3">
          <a
            href={DOCS_GUIDE_PDF}
            target="_blank"
            rel="noreferrer"
            className="block overflow-hidden rounded-lg bg-surface-2"
          >
            {/* plain img: public static asset, avoid /_next/image + auth middleware on /agam */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={DOCS_GUIDE_IMAGE}
              alt="הסבר על המסמכים שיש להעלות"
              className="mx-auto h-auto w-full object-contain"
            />
          </a>
          <a
            href={DOCS_GUIDE_PDF}
            target="_blank"
            rel="noreferrer"
            className={`${secondaryButtonClass} w-full`}
          >
            פתיחת הקובץ המלא (PDF)
          </a>
        </div>
      </Modal>
    </div>
  );
}
