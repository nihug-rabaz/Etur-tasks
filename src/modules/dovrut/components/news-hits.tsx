"use client";

import { useCallback, useEffect, useState } from "react";
import { dovrutFetch } from "@/modules/dovrut/lib/dovrut-fetch";

interface NewsHit {
  url: string;
  title: string;
  keyword: string | null;
  source: string | null;
  description: string | null;
  published_at: string;
  first_seen_at: string;
}

function isToday(iso: string): boolean {
  return new Date(iso).toDateString() === new Date().toDateString();
}

function formatWhen(iso: string): string {
  const date = new Date(iso);
  const time = date.toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" });
  return isToday(iso)
    ? `היום ${time}`
    : `${date.toLocaleDateString("he-IL", { day: "numeric", month: "numeric" })} ${time}`;
}

/** What the automatic news watch found in the last days. */
export function NewsHits() {
  const [hits, setHits] = useState<NewsHit[] | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await dovrutFetch<{ articles: NewsHit[] }>("/api/dovrut/news/recent");
      setHits(data.articles);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "טעינת התוצאות נכשלה");
    }
  }, []);

  useEffect(() => {
    void load();
    // The app may already be open behind the notification.
    const onVisible = () => {
      if (document.visibilityState === "visible") void load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [load]);

  const groups = [
    { title: "תוצאות מהיום", rows: (hits ?? []).filter((hit) => isToday(hit.first_seen_at)) },
    { title: "מהימים האחרונים", rows: (hits ?? []).filter((hit) => !isToday(hit.first_seen_at)) },
  ];

  return (
    <section aria-label="תוצאות אחרונות" className="space-y-4">
      {error ? <p className="text-sm font-semibold text-rose-600">{error}</p> : null}
      {groups.map((group, index) =>
        group.rows.length > 0 || index === 0 ? (
          <div key={group.title} className="space-y-2">
            <h2 className="text-lg font-extrabold text-text-primary">
              {group.title}
              {group.rows.length > 0 ? ` (${group.rows.length})` : ""}
            </h2>
            {group.rows.length === 0 && !error ? (
              <p className="text-sm text-text-secondary">
                {hits ? "לא נמצאו היום כתבות חדשות" : "טוען תוצאות…"}
              </p>
            ) : null}
            <ul className="space-y-2">
              {group.rows.map((hit) => (
                <li key={hit.url}>
                  <a
                    href={hit.url}
                    target="_blank"
                    rel="noreferrer"
                    className="block rounded-2xl bg-surface-1 p-4 shadow-[var(--shadow-soft)] transition hover:ring-2 hover:ring-accent-primary/30"
                  >
                    <p className="break-words text-base font-extrabold leading-snug text-accent-primary">
                      {hit.title}
                    </p>
                    <p className="mt-1 text-xs font-semibold text-text-secondary">
                      {[hit.source, formatWhen(hit.published_at), hit.keyword && `חיפוש: ${hit.keyword}`]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ) : null,
      )}
    </section>
  );
}
