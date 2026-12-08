"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { DovrutAudienceMessage, DovrutDomain } from "@/modules/dovrut/types";
import { DOMAIN_LABELS } from "@/modules/dovrut/lib/approval-flows";
import { DOVRUT_AUDIENCES, type DovrutAudience } from "@/modules/dovrut/lib/audiences";

export function DovrutAudiencesPage() {
  const [messages, setMessages] = useState<DovrutAudienceMessage[]>([]);
  const [expanded, setExpanded] = useState<DovrutAudience | null>(null);
  const [adding, setAdding] = useState(false);
  const [audience, setAudience] = useState<DovrutAudience | "">(DOVRUT_AUDIENCES[0]);
  const [domain, setDomain] = useState<DovrutDomain | "">("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const response = await fetch("/api/dovrut/audiences");
    const data = await response.json();
    setMessages(Array.isArray(data.messages) ? data.messages : []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const grouped = useMemo(() => {
    const buckets = new Map<string, DovrutAudienceMessage[]>();
    for (const audienceName of DOVRUT_AUDIENCES) buckets.set(audienceName, []);
    for (const message of messages) {
      const list = buckets.get(message.audience) ?? [];
      list.push(message);
      buckets.set(message.audience, list);
    }
    return buckets;
  }, [messages]);

  const createMessage = async () => {
    if (!audience || !title.trim()) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/dovrut/audiences", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audience,
          domain: domain || null,
          title: title.trim(),
          body: body.trim(),
        }),
      });
      if (!response.ok) {
        setError("שמירת מסר נכשלה");
        return;
      }
      setTitle("");
      setBody("");
      setAdding(false);
      setExpanded(audience);
      await load();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-3 py-4 sm:px-0 sm:py-0">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-text-primary">מסרים</h1>
          <p className="mt-1 text-sm text-text-muted">
            קהלי יעד ככרטיסים — לחצו לפתיחה, הוסיפו מסר עם +
          </p>
        </div>
        <button
          type="button"
          aria-label="מסר חדש"
          aria-expanded={adding}
          onClick={() => setAdding((open) => !open)}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-accent-primary text-lg font-bold text-white shadow-[var(--shadow-soft)]"
        >
          {adding ? "−" : "+"}
        </button>
      </div>

      {adding ? (
        <div className="dashboard-glass rounded-3xl p-4">
          <h2 className="mb-3 text-sm font-extrabold">מסר חדש</h2>
          <div className="flex flex-col gap-2">
            <div className="grid grid-cols-2 gap-2">
              <select
                value={audience}
                onChange={(e) => setAudience(e.target.value as DovrutAudience)}
                className="w-full rounded-xl bg-surface-2 px-3 py-2 text-sm"
              >
                {DOVRUT_AUDIENCES.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
              <select
                value={domain}
                onChange={(e) => setDomain(e.target.value as DovrutDomain | "")}
                className="w-full rounded-xl bg-surface-2 px-3 py-2 text-sm"
              >
                <option value="">ללא תחום</option>
                {Object.entries(DOMAIN_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="כותרת מסר"
              className="w-full rounded-xl bg-surface-2 px-3 py-2 text-sm outline-none"
            />
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="גוף המסר"
              className="min-h-24 w-full rounded-xl bg-surface-2 px-3 py-2 text-sm outline-none"
            />
          </div>
          <button
            type="button"
            disabled={saving || !audience || !title.trim()}
            onClick={() => void createMessage()}
            className="mt-3 rounded-xl bg-accent-primary px-4 py-2 text-sm font-bold text-white disabled:opacity-40"
          >
            שמור מסר
          </button>
          {error ? <p className="mt-2 text-xs font-semibold text-rose-600">{error}</p> : null}
        </div>
      ) : null}

      <ul className="grid gap-3 sm:grid-cols-2">
        {DOVRUT_AUDIENCES.map((audienceName) => {
          const list = grouped.get(audienceName) ?? [];
          const isOpen = expanded === audienceName;
          return (
            <li key={audienceName} className="min-w-0">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setExpanded(isOpen ? null : audienceName)}
                className={`block w-full min-w-0 overflow-hidden rounded-2xl bg-surface-1 px-4 py-3 text-start shadow-[var(--shadow-soft)] transition hover:ring-2 hover:ring-accent-primary/25 ${
                  isOpen ? "ring-2 ring-accent-primary/30" : ""
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="break-words text-sm font-extrabold text-text-primary">
                    {audienceName}
                  </p>
                  <span className="shrink-0 rounded-full bg-violet-500/12 px-2 py-0.5 text-[11px] font-bold text-violet-800 dark:text-violet-200">
                    {list.length} מסרים
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-text-muted">
                  {isOpen ? "לחצו לסגירה" : "לחצו לפתיחת המסרים"}
                </p>
              </button>
              {isOpen ? (
                <div className="mt-2 space-y-2 rounded-2xl bg-surface-2/40 p-2">
                  {list.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-black/10 px-4 py-5 text-center text-sm text-text-muted dark:border-white/15">
                      אין מסרים לקהל זה
                    </p>
                  ) : (
                    list.map((message) => (
                      <article
                        key={message.id}
                        className="min-w-0 overflow-hidden rounded-xl bg-surface-1 px-4 py-3 shadow-[var(--shadow-soft)]"
                      >
                        <p className="break-words text-sm font-bold">{message.title}</p>
                        <p className="text-[11px] text-text-muted">
                          {message.domain
                            ? `תחום: ${DOMAIN_LABELS[message.domain]}`
                            : "ללא תחום"}
                        </p>
                        {message.body ? (
                          <p className="mt-1 break-words text-sm text-text-secondary">
                            {message.body}
                          </p>
                        ) : null}
                      </article>
                    ))
                  )}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
