"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { ApproverEmblem } from "@/modules/dovrut/components/approver-emblem";
import { ItemTags, SocialKindBadge } from "@/modules/dovrut/components/item-card";
import { WhatsAppIcon } from "@/modules/dovrut/components/whatsapp-icon";
import {
  APPROVAL_ROLE_SHORT_LABELS,
  APPROVAL_TRAFFIC_STEPS,
  approverName,
  isRejected,
  type ApprovalTrafficStep,
} from "@/modules/dovrut/lib/approval-traffic-light";
import { dovrutFetch, emitDovrutMutated } from "@/modules/dovrut/lib/dovrut-fetch";
import {
  isSocialContentMissing,
  isVideoItem,
  isWaitingForApprover,
} from "@/modules/dovrut/lib/item-display";
import { notifyChildClosed } from "@/modules/dovrut/lib/parent-done";
import { copyText, needsPaste, openWhatsApp, PASTE_HINT } from "@/modules/dovrut/lib/open-whatsapp";
import { shortBlurb } from "@/modules/dovrut/lib/text";
import { fieldClass } from "@/modules/dovrut/lib/ui";
import { useDovrutPermissions } from "@/modules/dovrut/lib/use-dovrut-permissions";
import type { DovrutConcept } from "@/modules/dovrut/types";

const COLUMN_TONE: Record<ApprovalTrafficStep, string> = {
  waiting_branch_head: "bg-cyan-700",
  waiting_deputy_commander: "bg-violet-600",
  waiting_chief_rabbi: "bg-emerald-700",
  waiting_spokesperson_officer: "bg-sky-800",
};

export function DovrutApprovalsPage() {
  const focusId = useSearchParams().get("item");
  const { canEdit, canApprove } = useDovrutPermissions();
  const isMobile = useIsMobile();
  /** Lists the user opened or closed. The others are closed on a phone, and open elsewhere. */
  const [toggledLists, setToggledLists] = useState<Partial<Record<ApprovalTrafficStep, boolean>>>({});
  const [concepts, setConcepts] = useState<DovrutConcept[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await dovrutFetch<{ concepts: DovrutConcept[] }>(
        "/api/dovrut/concepts?activeOnly=1",
      );
      setConcepts(data.concepts.filter(isWaitingForApprover));
    } catch (err) {
      setError(err instanceof Error ? err.message : "טעינה נכשלה");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const columns = useMemo(
    () =>
      APPROVAL_TRAFFIC_STEPS.map((step) => ({
        step,
        rows: concepts.filter((item) => item.approval_status === step),
      })),
    [concepts],
  );

  const toggle = (id: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  };

  const send = async (ids: string[]) => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const data = await dovrutFetch<{ waMeUrl: string; message: string; phoneConfigured: boolean }>(
        "/api/dovrut/approvals/send",
        { method: "POST", body: JSON.stringify({ conceptIds: ids }) },
      );
      const copied = await copyText(data.message);
      setMessage(
        data.phoneConfigured
          ? "ההודעה נפתחה בוואטסאפ, נשאר ללחוץ שם על שליחה."
          : `אין טלפון למאשר הזה ב״ניהול מאשרים״, אז בחרו איש קשר בוואטסאפ.${copied ? " ההודעה גם הועתקה." : ""}`,
      );
      setSelected(new Set());
      await load();
      emitDovrutMutated();
      if (needsPaste(data.waMeUrl, copied)) setMessage(PASTE_HINT);
      openWhatsApp(data.waMeUrl, copied);
    } catch (err) {
      setError(err instanceof Error ? err.message : "השליחה נכשלה");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (item: DovrutConcept) => {
    if (!window.confirm(`להעביר את ״${item.name}״ לסל המחזור?`)) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await dovrutFetch(`/api/dovrut/concepts/${item.id}`, { method: "DELETE" });
      setMessage(`${item.name}: הועבר לסל המחזור`);
      await load();
      emitDovrutMutated();
      notifyChildClosed("project", item.project_id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "מחיקה נכשלה");
    } finally {
      setBusy(false);
    }
  };

  const decide = async (item: DovrutConcept, action: "approve" | "reject", notes: string) => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await dovrutFetch(`/api/dovrut/concepts/${item.id}/approval`, {
        method: "POST",
        body: JSON.stringify({ action, approvalStep: item.approval_status,
          notes,
          version: item.updated_at,
        }),
      });
      setMessage(`${item.name}: ${action === "approve" ? "אושר" : "נדחה"}`);
      await load();
      emitDovrutMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "הפעולה נכשלה");
      // It may have changed since the page was opened: show what there is to approve now.
      await load();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-3 py-4 sm:px-6 sm:py-6">
      <div>
        <h1 className="text-2xl font-black text-text-primary">אישורי אייטמים</h1>
        <p className="mt-1 text-sm text-text-secondary">
          {canEdit
            ? "סמנו אייטמים, או שלחו עמודה שלמה. המאשר מקבל בוואטסאפ קישור אחד לכולם."
            : "האייטמים שממתינים לכל מאשר"}
        </p>
      </div>
      {/* Sticky: the answer is in sight also after pressing a button far down the list. */}
      <div aria-live="polite" className="sticky top-20 z-20">
        {error || message ? (
          <p
            className={`rounded-2xl bg-surface-1 px-4 py-3 text-sm font-bold shadow-lg ring-1 ring-black/5 dark:ring-white/10 ${
              error ? "text-rose-600 dark:text-rose-300" : "text-accent-primary"
            }`}
          >
            {error || message}
          </p>
        ) : null}
      </div>

      <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-4">
        {columns.map(({ step, rows }) => {
          const picked = rows.filter((item) => selected.has(item.id));
          // Rejected items are sent again one by one, after they were fixed.
          // A post without text or a video without a file has nothing to approve yet.
          const incomplete = rows.filter(isSocialContentMissing).length;
          const open = rows.filter((item) => !isRejected(item) && !isSocialContentMissing(item));
          const unsent = open.filter((item) => !item.approval_dispatch_sent_at);
          const target = picked.length > 0 ? picked : unsent.length > 0 ? unsent : open;
          const label =
            picked.length > 0
              ? `שלח לאישור ${picked.length} מסומנים`
              : unsent.length > 0
                ? `שלח לאישור (${unsent.length})`
                : `שלח שוב לאישור (${open.length})`;
          // A link to one item opens the list it is in.
          const expanded =
            toggledLists[step] ?? (!isMobile || rows.some((item) => item.id === focusId));
          const listId = `approvals-${step}`;
          return (
            <section
              key={step}
              aria-label={`ממתינים ל${APPROVAL_ROLE_SHORT_LABELS[step]}`}
              className="dashboard-glass overflow-hidden rounded-3xl"
            >
              <h2>
                <button
                  type="button"
                  aria-expanded={expanded}
                  aria-controls={listId}
                  onClick={() => setToggledLists((current) => ({ ...current, [step]: !expanded }))}
                  className={`flex w-full items-center gap-3 px-4 py-3 text-start text-white transition hover:brightness-110 ${COLUMN_TONE[step]}`}
                >
                  <ApproverEmblem step={step} />
                  <span className="flex-1 text-xl font-black">{APPROVAL_ROLE_SHORT_LABELS[step]}</span>
                  <span className="rounded-full bg-white/20 px-3 py-1 text-sm font-extrabold tabular-nums">
                    {rows.length}
                  </span>
                  <ChevronDown
                    size={22}
                    aria-hidden
                    className={`shrink-0 transition-transform ${expanded ? "rotate-180" : ""}`}
                  />
                </button>
              </h2>
              <div id={listId} hidden={!expanded} className="space-y-3 p-3">
                {canEdit && target.length > 0 ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void send(target.map((item) => item.id))}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-700 px-4 py-3 text-base font-extrabold text-white transition hover:brightness-110 disabled:opacity-50"
                  >
                    <WhatsAppIcon />
                    {label}
                  </button>
                ) : null}
                {canEdit && incomplete > 0 ? (
                  <p className="rounded-2xl bg-amber-500/12 px-4 py-3 text-sm font-bold text-amber-900 dark:text-amber-100">
                    {incomplete === 1
                      ? "באייטם אחד חסר טקסט או סרטון. אפשר לשלוח אותו אחרי שמוסיפים."
                      : `ב-${incomplete} אייטמים חסר טקסט או סרטון. אפשר לשלוח אותם אחרי שמוסיפים.`}
                  </p>
                ) : null}
                <ul className="space-y-3">
                  {rows.map((item) => (
                    <ApprovalRow
                      key={item.id}
                      item={item}
                      focused={item.id === focusId}
                      checked={selected.has(item.id)}
                      busy={busy}
                      canEdit={canEdit}
                      canApprove={canApprove}
                      onToggle={() => toggle(item.id)}
                      onSend={() => void send([item.id])}
                      onDelete={() => void remove(item)}
                      onDecide={(action, notes) => void decide(item, action, notes)}
                    />
                  ))}
                </ul>
                {rows.length === 0 ? (
                  <p className="py-8 text-center text-sm text-text-muted">
                    {loading ? "טוען…" : "אין ממתינים"}
                  </p>
                ) : null}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function ApprovalRow({
  item,
  focused,
  checked,
  busy,
  canEdit,
  canApprove,
  onToggle,
  onSend,
  onDelete,
  onDecide,
}: {
  item: DovrutConcept;
  focused: boolean;
  checked: boolean;
  busy: boolean;
  canEdit: boolean;
  canApprove: boolean;
  onToggle: () => void;
  onSend: () => void;
  onDelete: () => void;
  onDecide: (action: "approve" | "reject", notes: string) => void;
}) {
  const [notes, setNotes] = useState("");
  const sent = Boolean(item.approval_dispatch_sent_at);
  const rejected = isRejected(item);
  const missing = isSocialContentMissing(item);
  const social = item.type === "social_media";
  const video = social && isVideoItem(item) ? item.draft_videos?.[0] : null;
  const blurb = item.type === "social_media" ? item.draft_text || item.details : item.details;
  return (
    <li
      className={`rounded-2xl bg-surface-1 p-4 shadow-[var(--shadow-soft)] ${
        checked || focused ? "ring-2 ring-accent-primary/50" : ""
      }`}
    >
      <div className="flex items-start gap-3">
        {canEdit && !missing ? (
          <input
            type="checkbox"
            checked={checked}
            onChange={onToggle}
            aria-label={`סמן את ${item.name}`}
            className="mt-1 h-5 w-5 shrink-0 accent-violet-600"
          />
        ) : null}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            {canApprove && !canEdit ? (
              // The approver role has no access to the item page.
              <p className="min-w-0 break-words text-base font-extrabold leading-snug text-text-primary">
                {item.name}
                <SocialKindBadge item={item} />
              </p>
            ) : (
              <Link
                href={`/dovrut/items/${item.id}`}
                className="min-w-0 break-words text-base font-extrabold leading-snug text-text-primary hover:text-accent-primary"
              >
                {item.name}
                <SocialKindBadge item={item} />
              </Link>
            )}
            <span
              className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
                rejected
                  ? "bg-rose-500/15 text-rose-800 dark:text-rose-200"
                  : sent
                    ? "bg-amber-500/20 text-amber-900 dark:text-amber-200"
                    : "bg-slate-500/12 text-text-secondary"
              }`}
            >
              {rejected
                ? `נדחה על ידי ${approverName(item.rejected_at_step)}`
                : sent
                  ? "ממתין לאישור"
                  : "טרם נשלח"}
            </span>
          </div>
          {rejected && item.rejection_reason ? (
            <p className="mt-1 break-words text-sm font-semibold text-rose-700 dark:text-rose-200">
              {item.rejection_reason}
            </p>
          ) : null}
          {blurb ? (
            blurb.length > 110 ? (
              <details className="group mt-1 text-sm text-text-secondary">
                <summary className="cursor-pointer list-none break-words [&::-webkit-details-marker]:hidden">
                  <span className="group-open:hidden">{shortBlurb(blurb, 110)} </span>
                  <span className="font-bold text-accent-primary group-open:hidden">הצג הכול</span>
                  <span className="hidden font-bold text-accent-primary group-open:inline">הצג פחות</span>
                </summary>
                <p className="mt-1 whitespace-pre-wrap break-words">{blurb}</p>
              </details>
            ) : (
              <p className="mt-1 whitespace-pre-wrap break-words text-sm text-text-secondary">
                {blurb}
              </p>
            )
          ) : null}
          {(item.interviewees ?? []).length > 0 ? (
            <p className="mt-1 text-xs text-text-secondary">
              מרואיינים: {(item.interviewees ?? []).join(", ")}
            </p>
          ) : null}
          <ItemTags item={item} />
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-2">
        {canEdit && missing ? (
          <Link
            href={`/dovrut/items/${item.id}`}
            className="inline-flex items-center rounded-xl bg-amber-500/20 px-3 py-2 text-xs font-extrabold text-amber-900 transition hover:bg-amber-500/30 dark:text-amber-100"
          >
            {isVideoItem(item) ? "חסר סרטון, להוספה ←" : "חסר טקסט לפוסט, להוספה ←"}
          </Link>
        ) : canEdit ? (
        <button
          type="button"
          disabled={busy}
          onClick={onSend}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/15 px-3 py-2 text-xs font-extrabold text-emerald-800 transition hover:bg-emerald-500/25 disabled:opacity-50 dark:text-emerald-200"
        >
          <WhatsAppIcon size={15} />
          {sent || rejected ? "שלח שוב" : "שלח רק את זה"}
        </button>
        ) : null}
        {canEdit && rejected ? (
          <button
            type="button"
            disabled={busy}
            onClick={onDelete}
            className="rounded-xl bg-rose-500/12 px-3 py-2 text-xs font-extrabold text-rose-800 transition hover:bg-rose-500/20 disabled:opacity-50 dark:text-rose-200"
          >
            מחק אייטם
          </button>
        ) : null}
        {canApprove ? (
        <details className="text-xs open:w-full">
          <summary className="cursor-pointer list-none rounded-xl px-2 py-2 text-end font-semibold text-text-muted hover:text-text-primary">
            אישור ידני
          </summary>
          <div className="mt-1 space-y-2">
            {video ? (
              <video
                src={`/api/dovrut/files/${video}`}
                controls
                playsInline
                preload="metadata"
                className="max-h-80 w-full rounded-xl bg-black"
              />
            ) : null}
            <textarea
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              aria-label="הערה לאישור או לדחייה"
              placeholder="הערה (לא חובה)"
              className={`${fieldClass} min-h-16`}
            />
            <div className="flex gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => onDecide("approve", notes.trim())}
                className="rounded-xl bg-emerald-700 px-4 py-2 font-bold text-white disabled:opacity-50"
              >
                אשר
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => onDecide("reject", notes.trim())}
                className="rounded-xl bg-rose-700 px-4 py-2 font-bold text-white disabled:opacity-50"
              >
                דחה
              </button>
            </div>
          </div>
        </details>
        ) : null}
      </div>
    </li>
  );
}
