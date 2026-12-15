"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Bell, BellRing, Check, ChevronDown, Loader2, Search, Send, Undo2, Users } from "lucide-react";
import { toast } from "sonner";
import { Modal } from "@/components/ui/modal";
import { agamFetch } from "@/modules/agam/lib/agam-fetch";
import {
  ANCHOR_LABELS,
  AUDIENCE_LABELS,
  PHASE_META,
  personalize,
  timingSentence,
  type NotificationAnchor,
  type NotificationAudience,
  type NotificationRuleConfig,
} from "@/modules/agam/lib/notification-rules";
import { fieldClass, panelClass, primaryButtonClass, secondaryButtonClass } from "@/modules/agam/lib/ui";
import type { AgamCandidate } from "@/modules/agam/types";

const cardClass = "ui-card rounded-xl bg-surface-1";

type Draft = {
  anchor: NotificationAnchor;
  days: number;
  direction: "before" | "after";
  sendTime: string;
  audience: NotificationAudience;
  title: string;
  body: string;
  linkUrl: string;
};

function toDraft(rule: NotificationRuleConfig): Draft {
  return {
    anchor: rule.anchor,
    days: Math.abs(rule.offsetDays),
    direction: rule.offsetDays < 0 ? "before" : "after",
    sendTime: rule.sendTime,
    audience: rule.audience,
    title: rule.title,
    body: rule.body,
    linkUrl: rule.linkUrl ?? "",
  };
}

function draftOffset(draft: Draft): number {
  if (draft.anchor === "registration") return Math.abs(draft.days);
  return draft.direction === "before" ? -Math.abs(draft.days) : Math.abs(draft.days);
}

function sameDraft(a: Draft, b: Draft): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function Switch({ checked, disabled, onChange, label }: { checked: boolean; disabled?: boolean; onChange: (next: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition disabled:opacity-50 ${
        checked ? "bg-emerald-600" : "bg-text-muted/35"
      }`}
    >
      <span
        className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
          checked ? "-translate-x-[1.375rem]" : "-translate-x-0.5"
        }`}
      />
    </button>
  );
}

function Segmented<T extends string>({ value, options, onChange }: { value: T; options: Array<{ value: T; label: string }>; onChange: (next: T) => void }) {
  return (
    <div className="inline-flex flex-wrap gap-1 rounded-xl bg-surface-2 p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
            value === option.value ? "bg-surface-1 text-text-primary shadow-sm" : "text-text-muted hover:text-text-primary"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function PushPreview({ title, body, name }: { title: string; body: string; name: string }) {
  return (
    <div className="rounded-xl bg-surface-2 p-3">
      <p className="mb-2 text-[11px] font-bold text-text-muted">כך זה ייראה אצל המועמד</p>
      <div className="flex items-start gap-3 rounded-xl bg-surface-1 p-3 shadow-sm">
        <Bell size={18} className="mt-0.5 shrink-0 text-sky-600" />
        <div className="min-w-0">
          <p className="text-sm font-extrabold text-text-primary">{title || "כותרת"}</p>
          <p className="mt-0.5 whitespace-pre-line text-[13px] leading-relaxed text-text-secondary">
            {personalize(body, name) || "תוכן ההודעה"}
          </p>
        </div>
      </div>
    </div>
  );
}

function RecipientsModal({
  rule,
  candidates,
  onClose,
  onSaved,
}: {
  rule: NotificationRuleConfig;
  candidates: AgamCandidate[];
  onClose: () => void;
  onSaved: (count: number) => void;
}) {
  const [selected, setSelected] = useState<Set<string> | null>(null);
  const [query, setQuery] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    agamFetch<{ candidateIds: string[] }>(`/api/agam/notifications/${rule.key}/targets`)
      .then((data) => alive && setSelected(new Set(data.candidateIds)))
      .catch(() => {
        toast.error("טעינת הנמענים נכשלה");
        if (alive) setSelected(new Set());
      });
    return () => {
      alive = false;
    };
  }, [rule.key]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rows = candidates.filter((candidate) => !candidate.archived);
    if (!q) return rows;
    return rows.filter((candidate) => `${candidate.full_name} ${candidate.cycle_name ?? ""}`.toLowerCase().includes(q));
  }, [candidates, query]);

  const toggle = (id: string) =>
    setSelected((current) => {
      const next = new Set(current ?? []);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const save = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      await agamFetch(`/api/agam/notifications/${rule.key}/targets`, {
        method: "PUT",
        body: JSON.stringify({ candidateIds: [...selected] }),
      });
      onSaved(selected.size);
      toast.success("רשימת הנמענים נשמרה");
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "השמירה נכשלה");
    } finally {
      setSaving(false);
    }
  };

  const allVisibleSelected = visible.length > 0 && visible.every((candidate) => selected?.has(candidate.id));

  return (
    <Modal
      open
      onClose={onClose}
      size="md"
      title="בחירת מועמדים"
      subtitle={rule.label}
      footer={
        <>
          <span className="me-auto text-xs font-semibold text-text-muted">נבחרו {selected?.size ?? 0}</span>
          <button type="button" className={secondaryButtonClass} onClick={onClose}>
            ביטול
          </button>
          <button type="button" className={primaryButtonClass} disabled={saving || !selected} onClick={() => void save()}>
            {saving ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
            שמירה
          </button>
        </>
      }
    >
      {!selected ? (
        <p className="flex items-center gap-2 text-sm text-text-muted">
          <Loader2 size={15} className="animate-spin" /> טוען…
        </p>
      ) : (
        <div className="space-y-3">
          <div className="flex gap-2">
            <div className="relative min-w-0 flex-1">
              <Search size={15} className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-text-muted" />
              <input
                className={`${fieldClass} pe-9`}
                placeholder="חיפוש לפי שם או מחזור…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
            <button
              type="button"
              className={secondaryButtonClass}
              onClick={() =>
                setSelected((current) => {
                  const next = new Set(current ?? []);
                  for (const candidate of visible) {
                    if (allVisibleSelected) next.delete(candidate.id);
                    else next.add(candidate.id);
                  }
                  return next;
                })
              }
            >
              {allVisibleSelected ? "נקה הכל" : "בחר הכל"}
            </button>
          </div>
          <ul className="divide-y divide-border-weak overflow-hidden rounded-xl ui-card">
            {visible.length === 0 ? <li className="p-4 text-sm text-text-muted">אין מועמדים להצגה</li> : null}
            {visible.map((candidate) => (
              <li key={candidate.id}>
                <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5 transition hover:bg-surface-2/70">
                  <input
                    type="checkbox"
                    className="h-4 w-4 shrink-0 accent-[var(--accent-primary)]"
                    checked={selected.has(candidate.id)}
                    onChange={() => toggle(candidate.id)}
                  />
                  <span className="min-w-0 flex-1 truncate text-sm font-bold text-text-primary">{candidate.full_name}</span>
                  {candidate.cycle_name ? <span className="shrink-0 text-xs text-text-muted">{candidate.cycle_name}</span> : null}
                  {candidate.linked_user_id === null ? (
                    <span className="shrink-0 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                      עוד לא נכנס לאתר
                    </span>
                  ) : null}
                </label>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Modal>
  );
}

function RuleCard({
  rule,
  candidates,
  onChange,
}: {
  rule: NotificationRuleConfig;
  candidates: AgamCandidate[];
  onChange: (next: NotificationRuleConfig) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Draft>(() => toDraft(rule));
  const [busy, setBusy] = useState<"save" | "toggle" | "test" | "reset" | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  const saved = useMemo(() => toDraft(rule), [rule]);
  const dirty = !sameDraft(draft, saved);
  const patch = (next: Partial<Draft>) => setDraft((current) => ({ ...current, ...next }));

  const toggle = async (enabled: boolean) => {
    setBusy("toggle");
    try {
      await agamFetch(`/api/agam/notifications/${rule.key}`, { method: "PUT", body: JSON.stringify({ enabled }) });
      onChange({ ...rule, enabled, customized: true });
      toast.success(enabled ? "ההתראה הופעלה" : "ההתראה כובתה");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "העדכון נכשל");
    } finally {
      setBusy(null);
    }
  };

  const save = async () => {
    setBusy("save");
    try {
      const offsetDays = draftOffset(draft);
      await agamFetch(`/api/agam/notifications/${rule.key}`, {
        method: "PUT",
        body: JSON.stringify({
          anchor: draft.anchor,
          offsetDays,
          sendTime: draft.sendTime,
          audience: draft.audience,
          title: draft.title,
          body: draft.body,
          linkUrl: draft.linkUrl.trim() || null,
        }),
      });
      onChange({
        ...rule,
        anchor: draft.anchor,
        offsetDays,
        sendTime: draft.sendTime,
        audience: draft.audience,
        title: draft.title.trim(),
        body: draft.body.trim(),
        linkUrl: draft.linkUrl.trim() || null,
        customized: true,
      });
      setDraft((current) => ({
        ...current,
        title: current.title.trim(),
        body: current.body.trim(),
        linkUrl: current.linkUrl.trim(),
      }));
      toast.success("ההגדרות נשמרו");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "השמירה נכשלה");
    } finally {
      setBusy(null);
    }
  };

  const sendTest = async () => {
    setBusy("test");
    try {
      await agamFetch(`/api/agam/notifications/${rule.key}/test`, { method: "POST" });
      toast.success("נשלחה אליך הודעת בדיקה");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "השליחה נכשלה");
    } finally {
      setBusy(null);
    }
  };

  const reset = async () => {
    setBusy("reset");
    try {
      await agamFetch(`/api/agam/notifications/${rule.key}`, { method: "DELETE" });
      const data = await agamFetch<{ rules: NotificationRuleConfig[] }>("/api/agam/notifications");
      const fresh = data.rules.find((row) => row.key === rule.key);
      if (fresh) {
        onChange(fresh);
        setDraft(toDraft(fresh));
      }
      toast.success("הוחזרה ברירת המחדל");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "השחזור נכשל");
    } finally {
      setBusy(null);
    }
  };

  const audienceText =
    rule.audience === "selected"
      ? `${AUDIENCE_LABELS.selected} (${rule.selectedCount})`
      : AUDIENCE_LABELS[rule.audience];

  return (
    <li className={`${cardClass} overflow-hidden`}>
      <div className="flex items-center gap-3 px-4 py-3">
        <Switch checked={rule.enabled} disabled={busy === "toggle"} onChange={(next) => void toggle(next)} label={rule.label} />
        <button type="button" className="min-w-0 flex-1 text-start" onClick={() => setOpen((current) => !current)}>
          <span className="block truncate text-sm font-extrabold text-text-primary">{rule.label}</span>
          <span className="mt-0.5 block truncate text-xs text-text-muted">
            {timingSentence(rule)} · {audienceText}
          </span>
        </button>
        {rule.sentCount > 0 ? (
          <span className="hidden shrink-0 text-xs font-semibold text-emerald-700 sm:inline dark:text-emerald-300">
            נשלח ל־{rule.sentCount}
          </span>
        ) : null}
        <button
          type="button"
          aria-label="עריכה"
          aria-expanded={open}
          onClick={() => setOpen((current) => !current)}
          className="shrink-0 rounded-lg p-1.5 text-text-muted transition hover:bg-surface-2 hover:text-text-primary"
        >
          <ChevronDown size={18} className={`transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
      </div>

      {open ? (
        <div className="space-y-4 px-4 pb-4 pt-1 ui-divider-top">
          <div className="space-y-2 pt-3">
            <p className="text-xs font-bold text-text-muted">מתי לשלוח</p>
            <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-text-secondary">
              <input
                type="number"
                min={0}
                max={120}
                value={draft.days}
                onChange={(event) => patch({ days: Math.max(0, Number(event.target.value) || 0) })}
                className={`${fieldClass} !w-20 text-center`}
                aria-label="מספר ימים"
              />
              <span>ימים</span>
              <select
                value={draft.anchor === "registration" ? "after" : draft.direction}
                disabled={draft.anchor === "registration"}
                onChange={(event) => patch({ direction: event.target.value as "before" | "after" })}
                className={`${fieldClass} !w-auto`}
                aria-label="לפני או אחרי"
              >
                <option value="after">אחרי</option>
                <option value="before">לפני</option>
              </select>
              <select
                value={draft.anchor}
                onChange={(event) => {
                  const anchor = event.target.value as NotificationAnchor;
                  patch(anchor === "registration" ? { anchor, direction: "after" } : { anchor });
                }}
                className={`${fieldClass} !w-auto`}
                aria-label="נקודת ייחוס"
              >
                {(Object.keys(ANCHOR_LABELS) as NotificationAnchor[]).map((key) => (
                  <option key={key} value={key}>
                    {ANCHOR_LABELS[key]}
                  </option>
                ))}
              </select>
              <span>בשעה</span>
              <input
                type="time"
                dir="ltr"
                value={draft.sendTime}
                onChange={(event) => patch({ sendTime: event.target.value })}
                className={`${fieldClass} !w-auto text-start tabular-nums`}
                aria-label="שעה"
              />
            </div>
            {draft.days === 0 ? (
              <p className="text-xs text-text-muted">0 ימים = באותו יום של {ANCHOR_LABELS[draft.anchor]}.</p>
            ) : null}
          </div>

          <div className="space-y-2">
            <p className="text-xs font-bold text-text-muted">למי לשלוח</p>
            <div className="flex flex-wrap items-center gap-2">
              <Segmented
                value={draft.audience}
                onChange={(audience) => patch({ audience })}
                options={(Object.keys(AUDIENCE_LABELS) as NotificationAudience[]).map((key) => ({
                  value: key,
                  label: AUDIENCE_LABELS[key],
                }))}
              />
              {draft.audience === "selected" ? (
                <button type="button" className={secondaryButtonClass} onClick={() => setPickerOpen(true)}>
                  <Users size={15} />
                  בחירת מועמדים ({rule.selectedCount})
                </button>
              ) : null}
            </div>
            {draft.audience === "selected" && rule.selectedCount === 0 ? (
              <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                עוד לא נבחרו מועמדים — ההתראה לא תישלח לאף אחד.
              </p>
            ) : null}
          </div>

          <div className="grid gap-3 lg:grid-cols-2">
            <div className="space-y-3">
              <label className="block space-y-1">
                <span className="text-xs font-bold text-text-muted">כותרת</span>
                <input className={fieldClass} value={draft.title} maxLength={120} onChange={(event) => patch({ title: event.target.value })} />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-bold text-text-muted">תוכן ההודעה</span>
                <textarea
                  className={`${fieldClass} min-h-28 resize-y leading-relaxed`}
                  value={draft.body}
                  maxLength={600}
                  onChange={(event) => patch({ body: event.target.value })}
                />
                <span className="block text-[11px] text-text-muted">
                  {"{שם}"} מוחלף בשם הפרטי של המועמד.
                </span>
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-bold text-text-muted">קישור בלחיצה על ההתראה</span>
                <input
                  className={`${fieldClass} text-start`}
                  dir="ltr"
                  placeholder="/agam/me"
                  value={draft.linkUrl}
                  onChange={(event) => patch({ linkUrl: event.target.value })}
                />
                <span className="block text-[11px] text-text-muted">
                  נתיב באתר (למשל /agam/me) או קישור מלא, למשל לחוברת ההכנה. ריק = התיק האישי.
                </span>
              </label>
            </div>
            <PushPreview title={draft.title} body={draft.body} name="ישראל ישראלי" />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={primaryButtonClass} disabled={!dirty || busy === "save"} onClick={() => void save()}>
              {busy === "save" ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
              שמירה
            </button>
            <button type="button" className={secondaryButtonClass} disabled={busy === "test" || dirty} onClick={() => void sendTest()} title={dirty ? "שמרו קודם" : undefined}>
              {busy === "test" ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
              שלח לי בדיקה
            </button>
            {rule.customized ? (
              <button type="button" className={`${secondaryButtonClass} ms-auto`} disabled={busy === "reset"} onClick={() => void reset()}>
                <Undo2 size={15} />
                ברירת מחדל
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {pickerOpen ? (
        <RecipientsModal
          rule={rule}
          candidates={candidates}
          onClose={() => setPickerOpen(false)}
          onSaved={(count) => onChange({ ...rule, selectedCount: count })}
        />
      ) : null}
    </li>
  );
}

export function NotificationSettings({ candidates }: { candidates: AgamCandidate[] }) {
  const [rules, setRules] = useState<NotificationRuleConfig[] | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await agamFetch<{ rules: NotificationRuleConfig[] }>("/api/agam/notifications");
      setRules(data.rules);
    } catch {
      toast.error("טעינת הגדרות ההתראות נכשלה");
      setRules([]);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (!rules) {
    return (
      <p className="flex items-center gap-2 p-4 text-sm text-text-muted">
        <Loader2 size={15} className="animate-spin" /> טוען…
      </p>
    );
  }

  const activeCount = rules.filter((rule) => rule.enabled).length;

  return (
    <div className="space-y-4">
      <section className={`${panelClass} p-4 sm:p-5`}>
        <div className="flex items-start gap-3">
          <BellRing size={22} className="mt-0.5 shrink-0 text-sky-600" />
          <div className="min-w-0">
            <h2 className="text-lg font-extrabold text-text-primary">התראות למועמדים</h2>
            <p className="mt-1 text-sm leading-relaxed text-text-secondary">
              כל התראה נשלחת אוטומטית, פעם אחת לכל מועמד (תזכורת שבועית — פעם בשבוע), בשעה שהגדרתם. היא מגיעה רק למועמדים שנכנסו לאתר ואישרו התראות.
              הכול כבוי עד שתפעילו.
            </p>
            <p className="mt-2 text-xs font-bold text-text-muted">
              {activeCount === 0 ? "אין התראות פעילות" : `${activeCount} מתוך ${rules.length} התראות פעילות`}
            </p>
          </div>
        </div>
      </section>

      {PHASE_META.map((phase) => {
        const list = rules.filter((rule) => rule.phase === phase.key);
        if (list.length === 0) return null;
        return (
          <section key={phase.key} className="space-y-2">
            <div className="px-1">
              <h3 className="text-sm font-extrabold text-text-primary">{phase.label}</h3>
              <p className="text-xs text-text-muted">{phase.hint}</p>
            </div>
            <ul className="space-y-2">
              {list.map((rule) => (
                <RuleCard
                  key={rule.key}
                  rule={rule}
                  candidates={candidates}
                  onChange={(next) => setRules((current) => current?.map((row) => (row.key === next.key ? next : row)) ?? current)}
                />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
