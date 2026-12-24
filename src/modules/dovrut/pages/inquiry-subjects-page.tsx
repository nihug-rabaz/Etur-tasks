"use client";

import { UserPlus } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Drawer } from "@/components/ui/drawer";
import { InquirySubjectForm } from "@/modules/dovrut/components/forms/inquiry-subject-form";
import { WhatsAppIcon } from "@/modules/dovrut/components/whatsapp-icon";
import { dovrutFetch } from "@/modules/dovrut/lib/dovrut-fetch";
import { copyText, needsPaste, openWhatsApp, PASTE_HINT } from "@/modules/dovrut/lib/open-whatsapp";
import { useDovrutMutatedReload } from "@/modules/dovrut/lib/use-dovrut-reload";
import { searchKey } from "@/modules/dovrut/lib/text";
import { fieldClass, primaryButtonClass } from "@/modules/dovrut/lib/ui";
import { useDovrutPermissions } from "@/modules/dovrut/lib/use-dovrut-permissions";
import type { DovrutInquirySubject } from "@/modules/dovrut/types";

export function DovrutInquirySubjectsPage() {
  const { canEdit } = useDovrutPermissions();
  const [subjects, setSubjects] = useState<DovrutInquirySubject[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await dovrutFetch<{ subjects: DovrutInquirySubject[] }>(
        "/api/dovrut/inquiry-subjects",
      );
      setSubjects(data.subjects);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "טעינה נכשלה");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);
  useDovrutMutatedReload(load);

  const visible = useMemo(() => {
    const q = searchKey(query);
    return subjects
      .filter(
        (row) =>
          !q ||
          [row.name, row.role_title, row.rank, row.hometown].some((value) =>
            searchKey(value).includes(q),
          ),
      )
      .sort((a, b) => a.name.localeCompare(b.name, "he"));
  }, [subjects, query]);

  const toggle = (id: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  };

  const sendToDuc = async () => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const data = await dovrutFetch<{ waMeUrl: string; text: string; phoneConfigured: boolean }>(
        "/api/dovrut/inquiry-subjects/send-duc",
        { method: "POST", body: JSON.stringify({ ids: [...selected] }) },
      );
      const copied = await copyText(data.text);
      setMessage(
        [
          data.phoneConfigured
            ? "ההודעה נפתחה בוואטסאפ לדו״צ."
            : "אין טלפון לדו״צ ב״ניהול מאשרים״, אז בחרו איש קשר בוואטסאפ.",
          copied ? "הטקסט גם הועתק, למקרה שההודעה נקטעת." : "",
        ].join(" "),
      );
      setSelected(new Set());
      if (needsPaste(data.waMeUrl, copied)) setMessage(PASTE_HINT);
      openWhatsApp(data.waMeUrl, copied);
    } catch (err) {
      setError(err instanceof Error ? err.message : "השליחה נכשלה");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 px-3 py-4 sm:px-6 sm:py-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-text-primary">תחקורי גורמים</h1>
          <p className="mt-1 text-sm text-text-secondary">
            {canEdit
              ? "סמנו גורמים כדי לשלוח את התחקורים שלהם לדו״צ"
              : "כרטיסי הרקע של המרואיינים"}
          </p>
        </div>
        {canEdit ? (
          <button type="button" onClick={() => setAdding(true)} className={primaryButtonClass}>
            <UserPlus size={18} aria-hidden />
            הוסף גורם
          </button>
        ) : null}
      </div>
      <input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        aria-label="חיפוש גורם"
        placeholder="חיפוש לפי שם, תפקיד, דרגה או עיר"
        className={fieldClass}
      />
      {selected.size > 0 ? (
        <div className="sticky top-2 z-20 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-surface-1 p-3 shadow-lg ring-1 ring-black/5 dark:ring-white/10">
          <button
            type="button"
            onClick={() => setSelected(new Set())}
            className="px-2 text-sm font-bold text-text-secondary"
          >
            נקה סימון ({selected.size})
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void sendToDuc()}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-extrabold text-white transition hover:brightness-110 disabled:opacity-50"
          >
            <WhatsAppIcon size={18} />
            שלח תחקורים לדו״צ
          </button>
        </div>
      ) : null}
      <div aria-live="polite">
        {error ? <p className="text-sm font-semibold text-rose-600">{error}</p> : null}
        {message ? <p className="text-sm font-semibold text-accent-primary">{message}</p> : null}
      </div>
      {visible.length > 0 ? (
        <ul className="divide-y divide-black/5 overflow-hidden rounded-3xl bg-surface-1 shadow-[var(--shadow-soft)] dark:divide-white/10">
          {visible.map((subject) => (
            <li
              key={subject.id}
              className={`flex items-center gap-3 px-4 ${selected.has(subject.id) ? "bg-accent-primary/8" : ""}`}
            >
              {canEdit ? (
                <input
                  type="checkbox"
                  checked={selected.has(subject.id)}
                  onChange={() => toggle(subject.id)}
                  aria-label={`סמן את ${subject.name}`}
                  className="h-5 w-5 shrink-0 accent-violet-600"
                />
              ) : null}
              <Link
                href={`/dovrut/inquiry-subjects/${subject.id}`}
                className="flex min-w-0 flex-1 flex-col py-3 hover:text-accent-primary sm:flex-row sm:items-baseline sm:gap-4"
              >
                <span className="break-words text-base font-extrabold sm:w-56 sm:shrink-0">
                  {subject.name}
                </span>
                <span className="min-w-0 break-words text-sm text-text-secondary">
                  {[subject.rank, subject.role_title].filter(Boolean).join(" · ") || "ללא תפקיד"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : !error ? (
        <p className="py-6 text-center text-sm text-text-muted">
          {loading ? "טוען גורמים…" : query.trim() ? "לא נמצאו גורמים בחיפוש" : "אין גורמי תחקור עדיין"}
        </p>
      ) : null}
      <Drawer open={adding} onClose={() => setAdding(false)} title="גורם חדש">
        <InquirySubjectForm
          submitLabel="צור כרטיס"
          onSaved={() => {
            setAdding(false);
            void load();
          }}
        />
      </Drawer>
    </div>
  );
}
