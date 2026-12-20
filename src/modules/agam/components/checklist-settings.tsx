"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { agamFetch } from "@/modules/agam/lib/agam-fetch";
import { CYCLE_SCHEDULE_FIELDS } from "@/modules/agam/lib/cycle-schedule";
import type { Bahad1ChecklistConfigItem } from "@/modules/agam/lib/bahad1-checklist";
import { fieldClass, primaryButtonClass, secondaryButtonClass } from "@/modules/agam/lib/ui";

/**
 * Admin tab "צ׳ק ליסט": the Bahad 1 checklist candidates tick in their file.
 * Each item opens either from the start, or once a cycle milestone's date has arrived.
 */
export function ChecklistSettings() {
  const [items, setItems] = useState<Bahad1ChecklistConfigItem[] | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void agamFetch<{ items: Bahad1ChecklistConfigItem[] }>("/api/agam/checklist")
      .then((data) => setItems(data.items))
      .catch(() => toast.error("טעינת הצ׳ק ליסט נכשלה"));
  }, []);

  if (!items) return <p className="text-sm text-text-muted">טוען…</p>;

  const update = (index: number, patch: Partial<Bahad1ChecklistConfigItem>) =>
    setItems((current) => current!.map((item, i) => (i === index ? { ...item, ...patch } : item)));

  const save = async () => {
    setSaving(true);
    try {
      const data = await agamFetch<{ items: Bahad1ChecklistConfigItem[] }>("/api/agam/checklist", {
        method: "PUT",
        body: JSON.stringify({ items: items.filter((item) => item.label.trim()) }),
      });
      setItems(data.items);
      toast.success("הצ׳ק ליסט נשמר");
    } catch {
      toast.error("השמירה נכשלה");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-4">
      <p className="text-sm leading-relaxed text-text-secondary">
        הפריטים שהמועמד מסמן בתיק שלו לקראת בה״ד 1. לכל פריט אפשר לקבוע מתי הוא נפתח: מההתחלה, או מתאריך של אבן דרך
        במחזור (למשל אחרי היום המכין).
      </p>
      <ul className="space-y-2">
        {items.map((item, index) => (
          <li
            key={`${item.id}-${index}`}
            className="grid grid-cols-1 items-center gap-2 rounded-xl bg-surface-2/60 p-2.5 sm:grid-cols-[minmax(0,1fr)_15rem_9rem_auto]"
          >
            <input
              className={fieldClass}
              value={item.label}
              placeholder="שם הפריט"
              onChange={(event) => update(index, { label: event.target.value })}
            />
            <select
              className={fieldClass}
              value={item.opensAfter ?? ""}
              onChange={(event) => update(index, { opensAfter: event.target.value || null })}
              aria-label="מתי נפתח"
            >
              <option value="">פתוח מההתחלה</option>
              {CYCLE_SCHEDULE_FIELDS.map((field) => (
                <option key={field.key} value={field.key}>
                  נפתח ב{field.label}
                </option>
              ))}
            </select>
            <select
              className={fieldClass}
              value={String(item.offsetDays ?? 0)}
              disabled={!item.opensAfter}
              onChange={(event) => update(index, { offsetDays: Number(event.target.value) })}
              aria-label="כמה ימים לפני"
            >
              <option value="0">באותו יום</option>
              <option value="-1">יום לפני</option>
              <option value="-2">יומיים לפני</option>
              <option value="-7">שבוע לפני</option>
            </select>
            <button
              type="button"
              className={secondaryButtonClass}
              aria-label="מחיקת פריט"
              onClick={() => setItems((current) => current!.filter((_, i) => i !== index))}
            >
              <Trash2 size={15} />
            </button>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={secondaryButtonClass}
          onClick={() => setItems((current) => [...current!, { id: "", label: "", opensAfter: null }])}
        >
          <Plus size={15} />
          פריט חדש
        </button>
        <button type="button" className={primaryButtonClass} disabled={saving} onClick={() => void save()}>
          {saving ? "שומר…" : "שמירה"}
        </button>
      </div>
    </section>
  );
}
