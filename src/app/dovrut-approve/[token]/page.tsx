"use client";

import { Check, X } from "lucide-react";
import { use, useCallback, useEffect, useState } from "react";
import { shortBlurb } from "@/modules/dovrut/lib/text";
import { fieldClass, panelClass } from "@/modules/dovrut/lib/ui";

type ItemState = "pending" | "approved" | "rejected" | "handled";
type Action = "approve" | "reject";

type ApprovalItem = {
  id: string;
  name: string;
  details: string | null;
  interviewees: string[];
  media_outlet: string | null;
  state: ItemState;
};

const STATE_LABEL: Record<Exclude<ItemState, "pending">, string> = {
  approved: "אושר",
  rejected: "נדחה",
  handled: "כבר טופל",
};

const SUMMARY_LENGTH = 180;

export default function DovrutPublicApprovePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);
  const endpoint = `/api/dovrut/public/approval/${encodeURIComponent(token)}`;
  const [items, setItems] = useState<ApprovalItem[] | null>(null);
  const [approver, setApprover] = useState("");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await fetch(endpoint, { cache: "no-store" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(typeof data.error === "string" ? data.error : "שגיאה בטעינה");
        return;
      }
      setItems(data.items as ApprovalItem[]);
      setApprover(data.approver ?? "");
      setError("");
    } catch {
      setError("אין חיבור לרשת. רעננו את הדף ונסו שוב.");
    }
  }, [endpoint]);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async (targets: ApprovalItem[], action: Action) => {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decisions: targets.map((item) => ({
            conceptId: item.id,
            action,
            notes: notes[item.id]?.trim() || undefined,
          })),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(typeof data.error === "string" ? data.error : "הפעולה נכשלה");
        return;
      }
      const results = data.results as Array<{
        conceptId: string;
        ok: boolean;
        state?: ItemState;
        error?: string;
      }>;
      setItems((current) =>
        (current ?? []).map((item) => {
          const result = results.find((row) => row.conceptId === item.id);
          return result?.state ? { ...item, state: result.state } : item;
        }),
      );
      const failed = results.find((row) => !row.ok);
      if (failed) setError(failed.error ?? "חלק מהאייטמים לא נשמרו");
    } catch {
      setError("אין חיבור לרשת. נסו שוב.");
    } finally {
      setBusy(false);
    }
  };

  const pending = (items ?? []).filter((item) => item.state === "pending");

  return (
    <main
      className="min-h-screen bg-gradient-to-b from-sky-50 to-slate-100 px-4 py-6 text-right dark:from-slate-900 dark:to-black sm:py-10"
      dir="rtl"
    >
      <div className="mx-auto w-full max-w-lg space-y-4">
        <header className="px-1">
          <p className="text-sm font-bold text-accent-primary">דוברות הרבנות הצבאית</p>
          <h1 className="mt-1 text-2xl font-black text-text-primary">
            {items && items.length > 1 ? "אייטמים לאישור" : "אייטם לאישור"}
            {approver ? ` · ${approver}` : ""}
          </h1>
        </header>

        {!items && !error ? <p className="px-1 text-base text-text-secondary">טוען…</p> : null}
        {error ? (
          <p
            role="alert"
            className="rounded-2xl bg-red-500/10 px-4 py-3 text-base font-bold text-red-700 dark:text-red-300"
          >
            {error}
          </p>
        ) : null}

        {pending.length > 1 ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => void submit(pending, "approve")}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-700 px-4 py-4 text-lg font-black text-white shadow-lg transition hover:brightness-110 disabled:opacity-50"
          >
            <Check size={22} aria-hidden />
            אשר הכל ({pending.length})
          </button>
        ) : null}

        {(items ?? []).map((item) => (
          <article key={item.id} className={`${panelClass} space-y-3 p-5`}>
            <div className="flex items-start justify-between gap-3">
              <h2 className="min-w-0 break-words text-xl font-black leading-snug text-text-primary">
                {item.name}
              </h2>
              {item.state !== "pending" ? (
                <span
                  className={`shrink-0 rounded-full px-3 py-1 text-sm font-extrabold ${
                    item.state === "approved"
                      ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200"
                      : item.state === "rejected"
                        ? "bg-rose-500/15 text-rose-800 dark:text-rose-200"
                        : "bg-surface-2 text-text-secondary"
                  }`}
                >
                  {STATE_LABEL[item.state]}
                </span>
              ) : null}
            </div>
            {item.details ? <ItemDetails text={item.details} /> : null}
            {item.interviewees.length > 0 ? (
              <p className="text-base text-text-primary">
                <span className="font-bold">מרואיינים: </span>
                {item.interviewees.join(", ")}
              </p>
            ) : null}
            {item.media_outlet ? (
              <p className="text-base text-text-primary">
                <span className="font-bold">מערכת: </span>
                {item.media_outlet}
              </p>
            ) : null}
            {item.state === "pending" ? (
              <>
                <textarea
                  value={notes[item.id] ?? ""}
                  onChange={(event) =>
                    setNotes((current) => ({ ...current, [item.id]: event.target.value }))
                  }
                  aria-label={`הערה על ${item.name}`}
                  placeholder="הערה (לא חובה)"
                  className={`${fieldClass} min-h-16 resize-y !text-base`}
                />
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void submit([item], "approve")}
                    className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-700 px-4 py-3.5 text-lg font-extrabold text-white transition hover:brightness-110 disabled:opacity-50"
                  >
                    <Check size={20} aria-hidden />
                    אישור
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void submit([item], "reject")}
                    className="flex items-center justify-center gap-2 rounded-2xl bg-rose-500/12 px-4 py-3.5 text-lg font-extrabold text-rose-800 transition hover:bg-rose-500/20 disabled:opacity-50 dark:text-rose-200"
                  >
                    <X size={20} aria-hidden />
                    דחייה
                  </button>
                </div>
              </>
            ) : null}
          </article>
        ))}

        {items && pending.length === 0 ? (
          <p className="px-1 text-center text-base font-bold text-text-secondary">
            הכול טופל, תודה. אפשר לסגור את הדף.
          </p>
        ) : null}
      </div>
    </main>
  );
}

function ItemDetails({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const short = shortBlurb(text, SUMMARY_LENGTH);
  const isLong = text.trim().length > SUMMARY_LENGTH;
  return (
    <div className="text-base leading-relaxed text-text-secondary">
      <p className={open ? "whitespace-pre-wrap break-words" : "break-words"}>
        {open ? text : short}
      </p>
      {isLong ? (
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="mt-1 text-sm font-bold text-accent-primary"
        >
          {open ? "פחות" : "לתיאור המלא"}
        </button>
      ) : null}
    </div>
  );
}
