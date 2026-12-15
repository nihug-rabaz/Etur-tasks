"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, ChevronDown, ClipboardList, Loader2, RotateCcw, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { Switch } from "@/modules/agam/components/notification-settings";
import { agamFetch } from "@/modules/agam/lib/agam-fetch";
import { CYCLE_SCHEDULE_FIELDS } from "@/modules/agam/lib/cycle-schedule";
import { processTaskTimingSentence, type ProcessTaskRuleConfig } from "@/modules/agam/lib/process-task-rules";
import { fieldClass, panelClass, primaryButtonClass, secondaryButtonClass } from "@/modules/agam/lib/ui";
import type { AgamCycle, AgamCycleScheduleKey } from "@/modules/agam/types";

const cardClass = "ui-card rounded-xl bg-surface-1";

const ANCHOR_LABEL = new Map(CYCLE_SCHEDULE_FIELDS.map((field) => [field.key, field.label]));

function anchorLabel(key: AgamCycleScheduleKey): string {
  return ANCHOR_LABEL.get(key) ?? key;
}

type Draft = {
  anchor: AgamCycleScheduleKey;
  days: number;
  direction: "before" | "after";
  title: string;
  description: string;
};

function toDraft(rule: ProcessTaskRuleConfig): Draft {
  return {
    anchor: rule.anchor,
    days: Math.abs(rule.offsetDays),
    direction: rule.offsetDays < 0 ? "before" : "after",
    title: rule.title,
    description: rule.description,
  };
}

function draftOffset(draft: Draft): number {
  return draft.direction === "before" ? -Math.abs(draft.days) : Math.abs(draft.days);
}

function RuleCard({ rule, onChange }: { rule: ProcessTaskRuleConfig; onChange: (next: ProcessTaskRuleConfig) => void }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Draft>(() => toDraft(rule));
  const [busy, setBusy] = useState<"save" | "toggle" | "reset" | null>(null);

  const saved = useMemo(() => toDraft(rule), [rule]);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const patch = (next: Partial<Draft>) => setDraft((current) => ({ ...current, ...next }));

  const toggle = async (enabled: boolean) => {
    setBusy("toggle");
    try {
      await agamFetch(`/api/agam/process-tasks/${rule.key}`, { method: "PUT", body: JSON.stringify({ enabled }) });
      onChange({ ...rule, enabled, customized: true });
      toast.success(enabled ? "המשימה הופעלה" : "המשימה כובתה");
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
      const title = draft.title.trim();
      const description = draft.description.trim();
      await agamFetch(`/api/agam/process-tasks/${rule.key}`, {
        method: "PUT",
        body: JSON.stringify({ anchor: draft.anchor, offsetDays, title, description }),
      });
      onChange({ ...rule, anchor: draft.anchor, offsetDays, title, description, customized: true });
      setDraft((current) => ({ ...current, title, description }));
      toast.success("ההגדרות נשמרו");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "השמירה נכשלה");
    } finally {
      setBusy(null);
    }
  };

  const reset = async () => {
    setBusy("reset");
    try {
      await agamFetch(`/api/agam/process-tasks/${rule.key}`, { method: "DELETE" });
      const data = await agamFetch<{ rules: ProcessTaskRuleConfig[] }>("/api/agam/process-tasks");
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

  return (
    <li className={`${cardClass} overflow-hidden`}>
      <div className="flex items-center gap-3 px-4 py-3">
        <Switch checked={rule.enabled} disabled={busy === "toggle"} onChange={(next) => void toggle(next)} label={rule.title} />
        <button type="button" className="min-w-0 flex-1 text-start" onClick={() => setOpen((current) => !current)}>
          <span className="block truncate text-sm font-extrabold text-text-primary">{rule.title}</span>
          <span className="mt-0.5 block truncate text-xs text-text-muted">
            מועד יעד: {processTaskTimingSentence(rule, anchorLabel(rule.anchor))}
          </span>
        </button>
        {rule.createdCount > 0 ? (
          <span className="hidden shrink-0 text-xs font-semibold text-emerald-700 sm:inline dark:text-emerald-300">
            {rule.createdCount === 1 ? "נוצרה במחזור אחד" : `נוצרה ב־${rule.createdCount} מחזורים`}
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
            <p className="text-xs font-bold text-text-muted">מועד יעד למשימה</p>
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
                value={draft.direction}
                onChange={(event) => patch({ direction: event.target.value as "before" | "after" })}
                className={`${fieldClass} !w-auto`}
                aria-label="לפני או אחרי"
              >
                <option value="after">אחרי</option>
                <option value="before">לפני</option>
              </select>
              <select
                value={draft.anchor}
                onChange={(event) => patch({ anchor: event.target.value as AgamCycleScheduleKey })}
                className={`${fieldClass} !w-auto`}
                aria-label="שלב במחזור"
              >
                {CYCLE_SCHEDULE_FIELDS.map((field) => (
                  <option key={field.key} value={field.key}>
                    {field.label}
                  </option>
                ))}
              </select>
            </div>
            <p className="text-xs text-text-muted">
              המשימה נוצרת כשמזינים תאריך לשלב הזה במחזור. 0 ימים = באותו יום.
            </p>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-bold text-text-muted">שם המשימה</span>
            <input className={fieldClass} value={draft.title} maxLength={200} onChange={(event) => patch({ title: event.target.value })} />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-bold text-text-muted">פירוט</span>
            <textarea
              className={`${fieldClass} min-h-24 resize-y leading-relaxed`}
              value={draft.description}
              maxLength={2000}
              onChange={(event) => patch({ description: event.target.value })}
            />
          </label>
          {rule.createdCount > 0 ? (
            <p className="text-xs text-text-muted">שינוי כאן חל על משימות שייווצרו מעכשיו. משימות שכבר נוצרו לא משתנות.</p>
          ) : null}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className={primaryButtonClass}
              disabled={!dirty || busy === "save" || !draft.title.trim()}
              onClick={() => void save()}
            >
              {busy === "save" ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
              שמירה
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
    </li>
  );
}

/** Delete a cycle's open manager tasks and recreate them from the current settings. */
function ResetCyclePanel({ onDone }: { onDone: () => void }) {
  const [cycles, setCycles] = useState<AgamCycle[]>([]);
  const [cycleId, setCycleId] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    agamFetch<{ cycles: AgamCycle[] }>("/api/agam/cycles")
      .then((data) => {
        const active = data.cycles
          .filter((cycle) => !cycle.archived)
          .sort((a, b) => String(a.cycle_date).localeCompare(String(b.cycle_date)));
        setCycles(active);
      })
      .catch(() => setCycles([]));
  }, []);

  const selected = cycles.find((cycle) => cycle.id === cycleId);

  const reset = async () => {
    setBusy(true);
    try {
      const result = await agamFetch<{ removed: number; created: number }>("/api/agam/process-tasks/reset", {
        method: "POST",
        body: JSON.stringify({ cycleId }),
      });
      toast.success(`המשימות אופסו · נמחקו ${result.removed} משימות פתוחות · נוצרו ${result.created}`);
      setConfirming(false);
      onDone();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "האיפוס נכשל");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={`${panelClass} space-y-3 p-4 sm:p-5`}>
      <div>
        <h3 className="text-sm font-extrabold text-text-primary">איפוס משימות למחזור</h3>
        <p className="mt-1 text-xs leading-relaxed text-text-muted">
          מוחק את המשימות הפתוחות של המחזור ויוצר אותן מחדש לפי ההגדרות כאן ולפי תאריכי המחזור. משימות שהושלמו נשארות ולא
          נוצרות שוב. משימות שמועד היעד שלהן כבר עבר לא נוצרות.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <select
          value={cycleId}
          onChange={(event) => {
            setCycleId(event.target.value);
            setConfirming(false);
          }}
          className={`${fieldClass} !w-auto`}
          aria-label="מחזור"
        >
          <option value="">בחירת מחזור…</option>
          {cycles.map((cycle) => (
            <option key={cycle.id} value={cycle.id}>
              {cycle.name}
            </option>
          ))}
        </select>
        {!confirming ? (
          <button type="button" className={secondaryButtonClass} disabled={!cycleId} onClick={() => setConfirming(true)}>
            <RotateCcw size={15} />
            איפוס
          </button>
        ) : (
          <>
            <span className="text-xs font-bold text-amber-700 dark:text-amber-300">
              למחוק את המשימות הפתוחות של {selected?.name} וליצור מחדש?
            </span>
            <button type="button" className={primaryButtonClass} disabled={busy} onClick={() => void reset()}>
              {busy ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
              כן, לאפס
            </button>
            <button type="button" className={secondaryButtonClass} disabled={busy} onClick={() => setConfirming(false)}>
              ביטול
            </button>
          </>
        )}
      </div>
    </section>
  );
}

/** "משימות למנהלים": the automatic process tasks, configured like the candidate notifications. */
export function ProcessTaskSettings({ managerNames }: { managerNames: string[] }) {
  const [rules, setRules] = useState<ProcessTaskRuleConfig[] | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await agamFetch<{ rules: ProcessTaskRuleConfig[] }>("/api/agam/process-tasks");
      setRules(data.rules);
    } catch {
      toast.error("טעינת המשימות למנהלים נכשלה");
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
          <ClipboardList size={22} className="mt-0.5 shrink-0 text-violet-600" />
          <div className="min-w-0">
            <h2 className="text-lg font-extrabold text-text-primary">משימות למנהלים</h2>
            <p className="mt-1 text-sm leading-relaxed text-text-secondary">
              כל משימה כאן נוצרת בניהול משימות (פרויקט ״קצונה״). היא נוצרת פעם אחת לכל מחזור, ברגע שמזינים תאריך לשלב שלה,
              עם מועד יעד לפי ההגדרה. משימה שמועד היעד שלה כבר עבר לא נוצרת.
            </p>
            <p className="mt-2 text-xs font-bold text-text-muted">
              משובצות ל: {managerNames.length > 0 ? managerNames.join(", ") : "מי שקבע את התאריך (לא נבחרו מנהלי תהליך — ניהול ← הגדרות)"}
            </p>
            <p className="mt-1 text-xs font-bold text-text-muted">
              {activeCount === 0 ? "אין משימות פעילות" : `${activeCount} מתוך ${rules.length} משימות פעילות`}
            </p>
          </div>
        </div>
      </section>

      <ResetCyclePanel onDone={() => void load()} />

      {CYCLE_SCHEDULE_FIELDS.map((field) => {
        const list = rules
          .filter((rule) => rule.anchor === field.key)
          .sort((a, b) => a.offsetDays - b.offsetDays);
        if (list.length === 0) return null;
        return (
          <section key={field.key} className="space-y-2">
            <h3 className="px-1 text-sm font-extrabold text-text-primary">{field.label}</h3>
            <ul className="space-y-2">
              {list.map((rule) => (
                <RuleCard
                  key={rule.key}
                  rule={rule}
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
