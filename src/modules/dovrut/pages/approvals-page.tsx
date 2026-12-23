"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ItemTags } from "@/modules/dovrut/components/item-card";
import { WhatsAppIcon } from "@/modules/dovrut/components/whatsapp-icon";
import {
  APPROVAL_ROLE_SHORT_LABELS,
  APPROVAL_TRAFFIC_STEPS,
  type ApprovalTrafficStep,
} from "@/modules/dovrut/lib/approval-traffic-light";
import { dovrutFetch, emitDovrutMutated } from "@/modules/dovrut/lib/dovrut-fetch";
import { isWaitingForApprover } from "@/modules/dovrut/lib/item-display";
import { copyText, needsPaste, openWhatsApp, PASTE_HINT } from "@/modules/dovrut/lib/open-whatsapp";
import { shortBlurb } from "@/modules/dovrut/lib/text";
import { fieldClass } from "@/modules/dovrut/lib/ui";
import { useDovrutPermissions } from "@/modules/dovrut/lib/use-dovrut-permissions";
import type { DovrutConcept } from "@/modules/dovrut/types";

const COLUMN_TONE: Record<ApprovalTrafficStep, string> = {
  waiting_branch_head: "bg-cyan-700",
  waiting_deputy_commander: "bg-violet-600",
  waiting_chief_rabbi: "bg-emerald-700",
};

export function DovrutApprovalsPage() {
  const focusId = useSearchParams().get("item");
  const { canEdit, canApprove } = useDovrutPermissions();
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

  const decide = async (item: DovrutConcept, action: "approve" | "reject", notes: string) => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await dovrutFetch(`/api/dovrut/concepts/${item.id}/approval`, {
        method: "POST",
        body: JSON.stringify({ action, approvalStep: item.approval_status, notes }),
      });
      setMessage(`${item.name}: ${action === "approve" ? "אושר" : "נדחה"}`);
      await load();
      emitDovrutMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "הפעולה נכשלה");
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
      <div aria-live="polite">
        {error ? <p className="text-sm font-semibold text-rose-600">{error}</p> : null}
        {message ? <p className="text-sm font-semibold text-accent-primary">{message}</p> : null}
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-3">
        {columns.map(({ step, rows }) => {
          const picked = rows.filter((item) => selected.has(item.id));
          const unsent = rows.filter((item) => !item.approval_dispatch_sent_at);
          const target = picked.length > 0 ? picked : unsent.length > 0 ? unsent : rows;
          const label =
            picked.length > 0
              ? `שלח לאישור ${picked.length} מסומנים`
              : unsent.length > 0
                ? `שלח לאישור (${unsent.length})`
                : `שלח שוב לאישור (${rows.length})`;
          return (
            <section
              key={step}
              aria-label={`ממתינים ל${APPROVAL_ROLE_SHORT_LABELS[step]}`}
              className="dashboard-glass overflow-hidden rounded-3xl"
            >
              <header
                className={`flex items-center justify-between gap-2 px-5 py-4 text-white ${COLUMN_TONE[step]}`}
              >
                <h2 className="text-xl font-black">{APPROVAL_ROLE_SHORT_LABELS[step]}</h2>
                <span className="rounded-full bg-white/20 px-3 py-1 text-sm font-extrabold tabular-nums">
                  {rows.length}
                </span>
              </header>
              <div className="space-y-3 p-3">
                {canEdit && rows.length > 0 ? (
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
  onDecide: (action: "approve" | "reject", notes: string) => void;
}) {
  const [notes, setNotes] = useState("");
  const sent = Boolean(item.approval_dispatch_sent_at);
  return (
    <li
      className={`rounded-2xl bg-surface-1 p-4 shadow-[var(--shadow-soft)] ${
        checked || focused ? "ring-2 ring-accent-primary/50" : ""
      }`}
    >
      <div className="flex items-start gap-3">
        {canEdit ? (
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
            <Link
              href={`/dovrut/items/${item.id}`}
              className="min-w-0 break-words text-base font-extrabold leading-snug text-text-primary hover:text-accent-primary"
            >
              {item.name}
            </Link>
            <span
              className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
                sent
                  ? "bg-sky-500/15 text-sky-800 dark:text-sky-200"
                  : "bg-amber-500/15 text-amber-900 dark:text-amber-200"
              }`}
            >
              {sent ? "נשלח וממתין לאישור" : "טרם נשלח"}
            </span>
          </div>
          {item.details ? (
            <p className="mt-1 break-words text-sm text-text-secondary">
              {shortBlurb(item.details, 110)}
            </p>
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
        {canEdit ? (
        <button
          type="button"
          disabled={busy}
          onClick={onSend}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/15 px-3 py-2 text-xs font-extrabold text-emerald-800 transition hover:bg-emerald-500/25 disabled:opacity-50 dark:text-emerald-200"
        >
          <WhatsAppIcon size={15} />
          {sent ? "שלח שוב" : "שלח רק את זה"}
        </button>
        ) : null}
        {canApprove ? (
        <details className="text-xs open:w-full">
          <summary className="cursor-pointer list-none rounded-xl px-2 py-2 text-end font-semibold text-text-muted hover:text-text-primary">
            אישור ידני
          </summary>
          <div className="mt-1 space-y-2">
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
