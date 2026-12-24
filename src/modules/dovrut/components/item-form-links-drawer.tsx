"use client";

import { Copy, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Drawer } from "@/components/ui/drawer";
import { WhatsAppIcon } from "@/modules/dovrut/components/whatsapp-icon";
import { dovrutFetch } from "@/modules/dovrut/lib/dovrut-fetch";
import { copyText, openWhatsApp } from "@/modules/dovrut/lib/open-whatsapp";
import { fieldClass, primaryButtonClass } from "@/modules/dovrut/lib/ui";
import { buildWaMeUrl } from "@/modules/dovrut/lib/wa-me";

type FormLink = { id: string; name: string; url: string; item_count: number };

const API = "/api/dovrut/item-forms";

function linkMessage(url: string): string {
  return [
    "*אייטם חדש לדוברות הרבנות הצבאית*",
    "ממלאים את הפרטים בקישור, והאייטם מגיע ישר אלינו:",
    url,
    "",
    "הקישור קבוע. אפשר לשמור אותו ולהשתמש בו לכל אייטם.",
  ].join("\n");
}

/** Links to the form that someone outside the system fills: send, copy, add and cancel. */
export function ItemFormLinksDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [forms, setForms] = useState<FormLink[] | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    dovrutFetch<{ forms: FormLink[] }>(API)
      .then((data) => {
        if (cancelled) return;
        setForms(data.forms);
        // The first link is almost always for the IDF spokesperson.
        if (data.forms.length === 0) setName("דו״צ");
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : "הפעולה נכשלה");
    } finally {
      setBusy(false);
    }
  };

  const add = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    void run(async () => {
      const data = await dovrutFetch<{ forms: FormLink[] }>(API, {
        method: "POST",
        body: JSON.stringify({ name }),
      });
      setForms(data.forms);
      setName("");
      setMessage("הקישור מוכן. נשאר לשלוח אותו.");
    });
  };

  const revoke = (form: FormLink) => {
    if (!window.confirm(`לבטל את הקישור של ${form.name}? מי שיש לו אותו לא יוכל לשלוח דרכו אייטמים.`)) {
      return;
    }
    void run(async () => {
      await dovrutFetch(`${API}/${form.id}`, { method: "DELETE" });
      setForms((current) => (current ?? []).filter((row) => row.id !== form.id));
      setMessage("הקישור בוטל");
    });
  };

  return (
    <Drawer open={open} onClose={onClose} title="טופס לאייטם מבחוץ">
      <div dir="rtl" className="space-y-4">
        <p className="text-sm text-text-secondary">
          מי שמקבל את הקישור ממלא אייטם בטלפון, בלי התחברות. האייטם נכנס לרשימה כמו כל אייטם חדש, ומגיעה התראה.
        </p>
        <div aria-live="polite">
          {error || message ? (
            <p className={`text-sm font-bold ${error ? "text-rose-600" : "text-accent-primary"}`}>
              {error || message}
            </p>
          ) : null}
        </div>
        {!forms && !error ? <p className="text-sm text-text-muted">טוען…</p> : null}
        <ul className="space-y-3">
          {(forms ?? []).map((form) => (
            <li key={form.id} className="space-y-3 rounded-2xl bg-surface-2/60 p-4">
              <div className="flex items-baseline justify-between gap-2">
                <span className="min-w-0 break-words text-lg font-black text-text-primary">{form.name}</span>
                <span className="shrink-0 text-xs font-bold text-text-secondary">
                  {form.item_count === 1 ? "הגיע אייטם אחד" : `הגיעו ${form.item_count} אייטמים`}
                </span>
              </div>
              <button
                type="button"
                // No phone: WhatsApp opens with the text ready and asks for the contact.
                onClick={() => openWhatsApp(buildWaMeUrl("", linkMessage(form.url)))}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-700 px-4 py-3 text-base font-extrabold text-white transition hover:brightness-110"
              >
                <WhatsAppIcon />
                שלח קישור בוואטסאפ
              </button>
              <div className="flex justify-between gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void copyText(form.url).then((copied) =>
                      setMessage(copied ? "הקישור הועתק" : "ההעתקה לא הצליחה"),
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-2 py-1.5 text-sm font-bold text-accent-primary"
                >
                  <Copy size={15} aria-hidden />
                  העתק קישור
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => revoke(form)}
                  className="inline-flex items-center gap-1.5 px-2 py-1.5 text-sm font-bold text-rose-700 disabled:opacity-50 dark:text-rose-300"
                >
                  <Trash2 size={15} aria-hidden />
                  בטל קישור
                </button>
              </div>
            </li>
          ))}
        </ul>
        {forms ? (
          <form onSubmit={add} className="space-y-2">
            <label className="block">
              <span className="mb-1.5 block text-sm font-bold text-text-primary">קישור חדש, למי?</span>
              <input
                value={name}
                maxLength={60}
                onChange={(event) => setName(event.target.value)}
                placeholder="לדוגמה: דו״צ"
                className={fieldClass}
              />
            </label>
            <button type="submit" disabled={busy || !name.trim()} className={`${primaryButtonClass} w-full`}>
              צור קישור
            </button>
          </form>
        ) : null}
      </div>
    </Drawer>
  );
}
