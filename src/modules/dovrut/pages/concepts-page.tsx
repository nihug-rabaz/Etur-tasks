"use client";

import { Link2 } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ItemCard } from "@/modules/dovrut/components/item-card";
import { ItemFormLinksDrawer } from "@/modules/dovrut/components/item-form-links-drawer";
import { dovrutFetch } from "@/modules/dovrut/lib/dovrut-fetch";
import {
  isWaitingForAcceptance,
  isWaitingForBriefing,
  itemWorkStatus,
} from "@/modules/dovrut/lib/item-display";
import { useDovrutMutatedReload } from "@/modules/dovrut/lib/use-dovrut-reload";
import { useDovrutPermissions } from "@/modules/dovrut/lib/use-dovrut-permissions";
import { fieldClass, pillActiveClass, pillIdleClass, softButtonClass } from "@/modules/dovrut/lib/ui";
import { searchKey } from "@/modules/dovrut/lib/text";
import type { DovrutConcept } from "@/modules/dovrut/types";

const FILTERS = [
  { id: "active", label: "פעילים" },
  { id: "briefing", label: "לא תודרכו" },
  { id: "publish", label: "ממתינים לפרסום" },
  { id: "outside", label: "הגיעו מבחוץ" },
  { id: "drafts", label: "טיוטות" },
  { id: "archived", label: "ארכיון" },
] as const;

type FilterId = (typeof FILTERS)[number]["id"];

const QUERY: Record<FilterId, string> = {
  active: "activeOnly=1",
  briefing: "activeOnly=1",
  publish: "activeOnly=1",
  outside: "scope=drafts",
  drafts: "scope=drafts",
  archived: "scope=archived",
};

export function DovrutConceptsPage() {
  const requested = useSearchParams().get("filter");
  const [filter, setFilter] = useState<FilterId>(
    FILTERS.find((item) => item.id === requested)?.id ?? "active",
  );
  const { canEdit } = useDovrutPermissions();
  const [formLinksOpen, setFormLinksOpen] = useState(false);
  const [concepts, setConcepts] = useState<DovrutConcept[]>([]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const apiQuery = QUERY[filter];

  const load = useCallback(async () => {
    try {
      const data = await dovrutFetch<{ concepts: DovrutConcept[] }>(
        `/api/dovrut/concepts?${apiQuery}`,
      );
      setConcepts(data.concepts);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "טעינה נכשלה");
    } finally {
      setLoading(false);
    }
  }, [apiQuery]);

  useEffect(() => {
    void load();
  }, [load]);
  useDovrutMutatedReload(load);

  const visible = useMemo(() => {
    const q = searchKey(query);
    return concepts.filter((item) => {
      if (filter === "briefing" && !isWaitingForBriefing(item)) return false;
      if (filter === "outside" && !isWaitingForAcceptance(item)) return false;
      if (filter === "drafts" && isWaitingForAcceptance(item)) return false;
      if (filter === "publish" && itemWorkStatus(item) !== "waiting_publish") return false;
      if (!q) return true;
      return [item.name, item.project_name, item.interviewer, item.media_outlet].some((value) =>
        searchKey(value).includes(q),
      );
    });
  }, [concepts, query, filter]);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-3 py-4 sm:px-6 sm:py-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-text-primary">אייטמים</h1>
          <p className="mt-1 text-sm text-text-secondary">כתבות, ראיונות וסושיאל</p>
        </div>
        {canEdit ? (
          <button type="button" onClick={() => setFormLinksOpen(true)} className={softButtonClass}>
            <Link2 size={17} aria-hidden />
            שלח טופס לאייטם מבחוץ
          </button>
        ) : null}
      </div>
      <ItemFormLinksDrawer open={formLinksOpen} onClose={() => setFormLinksOpen(false)} />
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={filter === item.id}
            onClick={() => setFilter(item.id)}
            className={filter === item.id ? pillActiveClass : pillIdleClass}
          >
            {item.label}
          </button>
        ))}
      </div>
      <input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        aria-label="חיפוש אייטם"
        placeholder="חיפוש לפי שם, מערכת, מראיין…"
        className={fieldClass}
      />
      {error ? <p className="text-sm font-semibold text-rose-600">{error}</p> : null}
      <ul className="space-y-3">
        {visible.map((item) => (
          <li key={item.id}>
            <ItemCard item={item} />
          </li>
        ))}
      </ul>
      {visible.length === 0 && !error ? (
        <p className="py-8 text-center text-sm text-text-muted">
          {loading ? "טוען אייטמים…" : "אין אייטמים להצגה"}
        </p>
      ) : null}
    </div>
  );
}
