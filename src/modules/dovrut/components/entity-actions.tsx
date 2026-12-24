"use client";

import { CheckCircle2, RotateCcw, Trash2 } from "lucide-react";
import { useState } from "react";
import { dovrutFetch, emitDovrutMutated } from "@/modules/dovrut/lib/dovrut-fetch";
import { notifyChildClosed, type ParentKind } from "@/modules/dovrut/lib/parent-done";
import { useDovrutPermissions } from "@/modules/dovrut/lib/use-dovrut-permissions";

const CONFIRM = {
  project: {
    complete: (name: string) =>
      `לסמן את הפרויקט ״${name}״ כהושלם ולהעביר לארכיון?\nאייטמים פתוחים יישארו פעילים.`,
    delete: (name: string) =>
      `להעביר את הפרויקט ״${name}״ לסל המחזור?\nהאייטמים שלו יישארו, בלי פרויקט.`,
  },
  campaign: {
    complete: (name: string) =>
      `לסמן את הקמפיין ״${name}״ כהושלם ולהעביר לארכיון?\nפרויקטים פתוחים יישארו פעילים.`,
    delete: (name: string) =>
      `למחוק את הקמפיין ״${name}״?\nהפרויקטים שלו יישארו, בלי קמפיין. אפשר לשחזר מסל המחזור במשך 30 יום.`,
  },
};

type EntityAction = "complete" | "reopen" | "delete";

/** "הושלם" and "מחיקה" of a project or a campaign, and "החזר לפעיל" when it is not active. */
export function EntityActions({
  kind,
  id,
  name,
  campaignId,
  status = "active",
  label,
  onDone,
}: {
  kind: ParentKind;
  id: string;
  name: string;
  /** The campaign of a project, to ask about it when this was its last open project. */
  campaignId?: string | null;
  status?: string;
  /** Says what the buttons act on, where a list holds buttons of both kinds. */
  label?: string;
  onDone?: (action: EntityAction) => void;
}) {
  const { canEdit } = useDovrutPermissions();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!canEdit) return null;

  const run = async (action: EntityAction) => {
    if (action !== "reopen" && !window.confirm(CONFIRM[kind][action](name))) return;
    setBusy(true);
    setError("");
    try {
      await dovrutFetch(
        `/api/dovrut/${kind === "project" ? "projects" : "campaigns"}/${id}`,
        action === "delete"
          ? { method: "DELETE" }
          : { method: "PUT", body: JSON.stringify({ status: action === "complete" ? "completed" : "active" }) },
      );
      emitDovrutMutated();
      if (kind === "project" && action !== "reopen") notifyChildClosed("campaign", campaignId);
      onDone?.(action);
    } catch (err) {
      setError(err instanceof Error ? err.message : "הפעולה נכשלה");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {label ? <span className="text-sm font-bold text-text-secondary">{label}</span> : null}
      {status !== "active" ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => void run("reopen")}
          className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500/12 px-3 py-1.5 text-xs font-bold text-sky-800 transition hover:bg-sky-500/20 disabled:opacity-50 dark:text-sky-200"
        >
          <RotateCcw size={16} aria-hidden />
          החזר לפעיל
        </button>
      ) : null}
      {status === "completed" || status === "draft" ? null : (
        <button
          type="button"
          disabled={busy}
          onClick={() => void run("complete")}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/12 px-3 py-1.5 text-xs font-bold text-emerald-800 transition hover:bg-emerald-500/20 disabled:opacity-50 dark:text-emerald-200"
        >
          <CheckCircle2 size={16} aria-hidden />
          הושלם
        </button>
      )}
      <button
        type="button"
        disabled={busy}
        onClick={() => void run("delete")}
        className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500/10 px-3 py-1.5 text-xs font-bold text-rose-800 transition hover:bg-rose-500/18 disabled:opacity-50 dark:text-rose-200"
      >
        <Trash2 size={16} aria-hidden />
        מחיקה
      </button>
      {error ? <span className="text-sm font-semibold text-rose-600">{error}</span> : null}
    </div>
  );
}
