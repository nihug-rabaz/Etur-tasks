"use client";

import { Check, LogOut, X } from "lucide-react";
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
  kind: string | null;
  post_text: string | null;
  video_ids: string[];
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
  const [left, setLeft] = useState(false);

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

  const exit = () => {
    window.close();
    // Browsers close only windows that a page opened, so otherwise a closing screen is shown.
    setTimeout(() => setLeft(true), 150);
  };

  const pending = (items ?? []).filter((item) => item.state === "pending");

  if (left) {
    return (
      <main
        className="flex min-h-screen flex-col items-center justify-center gap-4 bg-gradient-to-b from-sky-50 to-slate-100 px-4 text-center dark:from-slate-900 dark:to-black"
        dir="rtl"
      >
        <BrandLogo className="w-52 shadow-[var(--shadow-soft)]" />
        <h1 className="text-3xl font-black text-text-primary">תודה</h1>
        <p className="text-base text-text-secondary">
          {pending.length > 0
            ? `${pending.length === 1 ? "נשאר אייטם אחד" : `נשארו ${pending.length} אייטמים`} בלי תשובה. אפשר לחזור דרך אותו קישור.`
            : "אפשר לסגור את החלון."}
        </p>
        <button
          type="button"
          onClick={() => setLeft(false)}
          className="px-3 py-2 text-base font-bold text-accent-primary"
        >
          חזרה לרשימה
        </button>
      </main>
    );
  }

  return (
    <main
      className="min-h-screen bg-gradient-to-b from-sky-50 to-slate-100 px-4 py-6 text-right dark:from-slate-900 dark:to-black sm:py-10"
      dir="rtl"
    >
      <div className="mx-auto w-full max-w-lg space-y-4">
        <header className="overflow-hidden rounded-3xl bg-gradient-to-bl from-teal-700 via-cyan-800 to-slate-900 text-center text-white shadow-xl">
          <div className="bg-white px-6 py-4">
            <BrandLogo className="mx-auto w-60 sm:w-72" />
          </div>
          <div className="h-1 bg-gradient-to-l from-amber-300 via-amber-500 to-amber-300" aria-hidden />
          <div className="px-5 py-6">
            <p className="text-sm font-bold text-cyan-100">דוברות הרבנות הצבאית</p>
            <h1 className="mt-1 text-3xl font-black tracking-tight sm:text-4xl">
              {items && items.length === 1 ? "אייטם לאישור" : "אייטמים לאישור"}
            </h1>
            {approver || pending.length > 0 ? (
              <p className="mt-3 flex flex-wrap justify-center gap-2 text-sm font-extrabold">
                {approver ? (
                  <span className="rounded-full bg-white/15 px-4 py-1.5">לאישור {approver}</span>
                ) : null}
                {pending.length > 0 ? (
                  <span className="rounded-full bg-amber-300 px-4 py-1.5 text-amber-950">
                    {pending.length === 1 ? "ממתין אייטם אחד" : `ממתינים ${pending.length} אייטמים`}
                  </span>
                ) : null}
              </p>
            ) : null}
          </div>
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
            className="flex w-full items-center justify-center gap-2 min-h-12 rounded-xl bg-[#2f7d66] px-4 py-3 text-base font-bold text-white transition hover:bg-[#276b57] disabled:opacity-50"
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
                {item.kind ? (
                  <span className="ms-2 inline-block rounded-lg bg-pink-500/12 px-2 py-0.5 align-middle text-sm font-extrabold text-pink-800 dark:text-pink-200">
                    {item.kind}
                  </span>
                ) : null}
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
            {item.video_ids.map((id) => (
              <video
                key={id}
                src={`${endpoint}/files/${id}`}
                controls
                playsInline
                preload="metadata"
                className="max-h-[70vh] w-full rounded-2xl bg-black"
              />
            ))}
            {item.post_text && item.video_ids.length === 0 ? (
              <p className="whitespace-pre-wrap break-words rounded-2xl bg-surface-2/70 p-4 text-base leading-relaxed text-text-primary">
                {item.post_text}
              </p>
            ) : null}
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
                    className="flex items-center justify-center gap-2 min-h-12 rounded-xl bg-[#2f7d66] px-4 py-2.5 text-base font-bold text-white transition hover:bg-[#276b57] disabled:opacity-50"
                  >
                    <Check size={20} aria-hidden />
                    אישור
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void submit([item], "reject")}
                    className="flex items-center justify-center gap-2 min-h-12 rounded-xl bg-rose-500/10 px-4 py-2.5 text-base font-bold text-rose-800 transition hover:bg-rose-500/20 disabled:opacity-50 dark:text-rose-200"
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
            הכול טופל, תודה.
          </p>
        ) : null}
        {items ? (
          <button
            type="button"
            onClick={exit}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-surface-1 px-4 py-3.5 text-lg font-extrabold text-text-primary shadow-[var(--shadow-soft)] transition hover:brightness-[0.97]"
          >
            <LogOut size={20} aria-hidden />
            יציאה
          </button>
        ) : null}
      </div>
    </main>
  );
}

/** The file has wide white margins above and below, so only its middle is shown. */
function BrandLogo({ className }: { className: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/logo-mador-omtz.png"
      alt="מדור אומ״ץ, הרבנות הצבאית"
      width={1024}
      height={560}
      className={`aspect-[1024/560] h-auto rounded-2xl bg-white object-cover ${className}`}
    />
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
