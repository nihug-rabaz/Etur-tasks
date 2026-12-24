"use client";

import { CheckCircle2, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { dovrutFetch, emitDovrutMutated } from "@/modules/dovrut/lib/dovrut-fetch";
import {
  CHILD_CLOSED_EVENT,
  notifyChildClosed,
  type ParentKind,
} from "@/modules/dovrut/lib/parent-done";

type Parent = { kind: ParentKind; id: string; name: string; campaignId: string | null };

const TEXT = {
  project: { title: "כל האייטמים בפרויקט נסגרו", what: "הפרויקט", api: "projects" },
  campaign: { title: "כל הפרויקטים בקמפיין הסתיימו", what: "הקמפיין", api: "campaigns" },
};

/** Asks what to do with a project / campaign once everything under it was closed. */
export function ParentDonePrompt() {
  const [parent, setParent] = useState<Parent | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const onClosed = async (event: Event) => {
      const { kind, id } = (event as CustomEvent<{ kind: ParentKind; id: string }>).detail;
      try {
        const data = await dovrutFetch<{ done: boolean; name: string; campaignId: string | null }>(
          `/api/dovrut/parent-done?kind=${kind}&id=${id}`,
        );
        if (!data.done) return;
        setError("");
        setParent({ kind, id, name: data.name, campaignId: data.campaignId });
      } catch {
        // Only a reminder: the project can always be closed from its own page.
      }
    };
    window.addEventListener(CHILD_CLOSED_EVENT, onClosed);
    return () => window.removeEventListener(CHILD_CLOSED_EVENT, onClosed);
  }, []);

  if (!parent) return null;
  const text = TEXT[parent.kind];

  const close = async (action: "complete" | "delete") => {
    setBusy(true);
    setError("");
    try {
      await dovrutFetch(
        `/api/dovrut/${text.api}/${parent.id}`,
        action === "delete"
          ? { method: "DELETE" }
          : { method: "PUT", body: JSON.stringify({ status: "completed" }) },
      );
      setParent(null);
      emitDovrutMutated();
      if (parent.kind === "project") notifyChildClosed("campaign", parent.campaignId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "הפעולה נכשלה");
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-labelledby="parent-done-title"
      className="fixed inset-0 z-[130] flex items-center justify-center bg-black/50 p-4 print:hidden"
    >
      <div className="w-full max-w-md space-y-4 rounded-3xl bg-surface-1 p-6 shadow-2xl">
        <div>
          <h2 id="parent-done-title" className="text-xl font-black text-text-primary">
            {text.title}
          </h2>
          <p className="mt-1 break-words text-base text-text-secondary">
            מה לעשות עם {text.what} ״{parent.name}״?
          </p>
        </div>
        {error ? <p className="text-sm font-semibold text-rose-600">{error}</p> : null}
        <div className="grid gap-2">
          <button
            type="button"
            autoFocus
            disabled={busy}
            onClick={() => void close("complete")}
            className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-700 px-4 py-3 text-base font-extrabold text-white disabled:opacity-50"
          >
            <CheckCircle2 size={20} aria-hidden />
            הושלם, להעביר לארכיון
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void close("delete")}
            className="flex items-center justify-center gap-2 rounded-2xl bg-rose-500/12 px-4 py-3 text-base font-extrabold text-rose-800 disabled:opacity-50 dark:text-rose-200"
          >
            <Trash2 size={20} aria-hidden />
            מחיקה לסל המחזור
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => setParent(null)}
            className="rounded-2xl px-4 py-2.5 text-sm font-bold text-text-secondary"
          >
            להשאיר פתוח
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
