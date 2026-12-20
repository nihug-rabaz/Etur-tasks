"use client";

import { useState, type ComponentType, type ReactNode } from "react";
import { ChevronLeft, ClipboardCheck, GraduationCap } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { caseCardClass } from "@/modules/agam/components/case-file-kit";
import { formatAgamDate } from "@/modules/agam/lib/date-format";
import type {
  CandidateFeedback,
  CandidateFeedbackItem,
} from "@/modules/agam/services/candidate-me.service";

type TabKey = "selection" | "prep";

const hairline = "border-border-weak/50";

function Outcome({ value }: { value: boolean | null }) {
  if (value == null) return null;
  return (
    <span
      className={`shrink-0 rounded-md border px-2 py-0.5 text-xs font-bold ${
        value
          ? "border-emerald-700/40 text-tone-success-ink dark:border-emerald-400/40"
          : "border-rose-700/40 text-tone-danger-ink dark:border-rose-400/40"
      }`}
    >
      {value ? "עבר" : "לא עבר"}
    </span>
  );
}

/** Document-style section: a quiet label above its content. */
function Block({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-2 text-xs font-bold text-text-muted">{label}</h3>
      {children}
    </section>
  );
}

function Paragraph({ children }: { children: string }) {
  return (
    <p className="whitespace-pre-wrap break-words text-sm leading-7 text-text-primary">{children}</p>
  );
}

function Summary({ title, children }: { title: string; children: string }) {
  return (
    <div className="rounded-lg bg-surface-2/70 px-4 py-3.5">
      <h3 className="mb-1.5 text-xs font-bold text-text-muted">{title}</h3>
      <Paragraph>{children}</Paragraph>
    </div>
  );
}

function Entry({
  name,
  date,
  outcome,
  kind,
  children,
}: {
  name: string | null;
  date: string;
  outcome?: boolean | null;
  kind?: string;
  children: ReactNode;
}) {
  return (
    <article className={`overflow-hidden rounded-xl border ${hairline} bg-surface-1`}>
      <header className={`flex items-center justify-between gap-3 border-b ${hairline} bg-surface-2/50 px-4 py-3`}>
        <div className="min-w-0">
          <p className="truncate text-sm font-extrabold text-text-primary">
            {kind ? `${kind} · ` : ""}
            {name?.trim() || "מעריך"}
          </p>
          <p className="mt-0.5 text-xs text-text-muted">{formatAgamDate(date)}</p>
        </div>
        {outcome != null ? <Outcome value={outcome} /> : null}
      </header>
      <div className="space-y-5 px-4 py-4">{children}</div>
    </article>
  );
}

function ScoreLine({ label, value, max, note }: { label: string; value: number; max: number; note?: string }) {
  const percent = Math.max(2, Math.min(100, Math.round((value / max) * 100)));
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm font-bold text-text-primary">{label}</span>
        <span className="tabular-nums text-text-primary" dir="ltr">
          <span className="text-2xl font-extrabold">{value}</span>
          <span className="text-sm font-semibold text-text-muted"> / {max}</span>
        </span>
      </div>
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-surface-2">
        <div className="h-full rounded-full bg-text-primary/80" style={{ width: `${percent}%` }} />
      </div>
      {note ? <p className="mt-1.5 text-xs text-text-muted">{note}</p> : null}
    </div>
  );
}

function CriteriaList({ items, max }: { items: CandidateFeedbackItem[]; max: number }) {
  return (
    <ul className={`divide-y ${hairline} overflow-hidden rounded-lg border ${hairline}`}>
      {items.map((item) => (
        <li key={item.key} className="px-3.5 py-3">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-sm font-bold text-text-primary">{item.label}</span>
            {item.score != null ? (
              <span className="shrink-0 tabular-nums text-sm font-extrabold text-text-primary" dir="ltr">
                {item.score}
                <span className="font-semibold text-text-muted"> / {max}</span>
              </span>
            ) : null}
          </div>
          {item.feedback ? (
            <div className="mt-1.5">
              <Paragraph>{item.feedback}</Paragraph>
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

function EmptyState({ text }: { text: string }) {
  return <p className="px-2 py-10 text-center text-sm font-semibold text-text-muted">{text}</p>;
}

function SelectionDay({ data }: { data: CandidateFeedback["selectionDay"] }) {
  if (data.evaluations.length === 0 && data.interviews.length === 0) {
    return <EmptyState text="עדיין לא נרשם משוב מיום המיונים." />;
  }
  return (
    <div className="space-y-4">
      {data.evaluations.map((row) => (
        <Entry key={row.id} name={row.evaluator_name} date={row.date} outcome={row.passed}>
          {row.final_score != null ? (
            <ScoreLine
              label="ציון סופי"
              value={row.final_score}
              max={100}
              note={row.weighted_score != null ? `ציון משוקלל: ${row.weighted_score}` : undefined}
            />
          ) : null}
          {row.criteria.length > 0 ? (
            <Block label="הערכה לפי קריטריונים (1–5)">
              <CriteriaList items={row.criteria} max={5} />
            </Block>
          ) : null}
          {row.final_feedback ? <Summary title="סיכום המעריך">{row.final_feedback}</Summary> : null}
        </Entry>
      ))}

      {data.interviews.map((row) => (
        <Entry key={row.id} name={row.evaluator_name} date={row.date} kind="ראיון אישי">
          {row.recommendation ? (
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-sm font-bold text-text-primary">המלצת המראיין</span>
              <span className="text-sm font-extrabold text-text-primary">{row.recommendation}</span>
            </div>
          ) : null}
          {row.assessment ? <Summary title="התרשמות המראיין">{row.assessment}</Summary> : null}
          {row.notes.map((section) => (
            <Block key={section.section} label={section.section}>
              <ul className={`divide-y ${hairline} overflow-hidden rounded-lg border ${hairline}`}>
                {section.items.map((item) => (
                  <li key={item.label} className="px-3.5 py-3">
                    <p className="text-xs font-bold text-text-muted">{item.label}</p>
                    <div className="mt-1">
                      <Paragraph>{item.text}</Paragraph>
                    </div>
                  </li>
                ))}
              </ul>
            </Block>
          ))}
        </Entry>
      ))}
    </div>
  );
}

function PrepDay({ rows }: { rows: CandidateFeedback["prepDay"] }) {
  if (rows.length === 0) {
    return <EmptyState text="עדיין לא נרשם משוב מהיום המכין." />;
  }
  return (
    <div className="space-y-4">
      {rows.map((row) => (
        <Entry key={row.id} name={row.evaluator_name} date={row.date} outcome={row.passed}>
          {row.average != null ? <ScoreLine label="ממוצע הציונים" value={row.average} max={100} /> : null}
          {row.items.length > 0 ? (
            <Block label="הערכה לפי תחומים (1–100)">
              <CriteriaList items={row.items} max={100} />
            </Block>
          ) : null}
          {row.general_impression ? <Summary title="התרשמות כללית">{row.general_impression}</Summary> : null}
        </Entry>
      ))}
    </div>
  );
}

function FeedbackRow({
  icon: Icon,
  iconClass,
  title,
  count,
  onClick,
}: {
  icon: ComponentType<{ size?: number; className?: string }>;
  iconClass: string;
  title: string;
  count: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full items-center gap-3 px-4 py-3.5 text-start transition hover:bg-surface-2/60 active:bg-surface-2"
    >
      <Icon size={18} className={`shrink-0 ${iconClass}`} />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-extrabold text-text-primary">{title}</span>
        <span className="block text-xs font-medium text-text-muted">
          {count > 0 ? (count === 1 ? "משוב אחד" : `${count} משובים`) : "עדיין אין משוב"}
        </span>
      </span>
      <ChevronLeft size={16} className="shrink-0 text-text-muted transition group-hover:-translate-x-0.5" />
    </button>
  );
}

/** Two entry rows ("יום מיונים" / "יום מכין"), each opening the written feedback in a modal. */
export function CandidateFeedbackCard({ feedback }: { feedback: CandidateFeedback }) {
  const [open, setOpen] = useState<TabKey | null>(null);
  const selectionCount = feedback.selectionDay.evaluations.length + feedback.selectionDay.interviews.length;
  const prepCount = feedback.prepDay.length;

  return (
    <>
      <section className={`${caseCardClass} divide-y ${hairline}`}>
        <FeedbackRow icon={ClipboardCheck} iconClass="text-tone-accent-ink" title="יום מיונים" count={selectionCount} onClick={() => setOpen("selection")} />
        <FeedbackRow icon={GraduationCap} iconClass="text-tone-info-ink" title="יום מכין" count={prepCount} onClick={() => setOpen("prep")} />
      </section>

      <Modal open={open === "selection"} onClose={() => setOpen(null)} title="יום מיונים" subtitle="משוב המעריכים" size="md">
        <SelectionDay data={feedback.selectionDay} />
      </Modal>
      <Modal open={open === "prep"} onClose={() => setOpen(null)} title="יום מכין" subtitle="משוב המעריכים" size="md">
        <PrepDay rows={feedback.prepDay} />
      </Modal>
    </>
  );
}

/**
 * Selection day + prep day feedback inline, for the candidate's "ציונים והערכות" section
 * (2026-12-17: no separate "יום מיונים" / "יום מכין" tabs — every score lives under ציונים).
 */
export function CandidateFeedbackInline({ feedback }: { feedback: CandidateFeedback }) {
  const hasSelection = feedback.selectionDay.evaluations.length + feedback.selectionDay.interviews.length > 0;
  const hasPrep = feedback.prepDay.length > 0;
  if (!hasSelection && !hasPrep) return null;
  return (
    <div className="space-y-4">
      {hasSelection ? (
        <div className="space-y-2">
          <p className="text-2xs font-extrabold text-text-muted">יום מיונים</p>
          <SelectionDay data={feedback.selectionDay} />
        </div>
      ) : null}
      {hasPrep ? (
        <div className="space-y-2">
          <p className="text-2xs font-extrabold text-text-muted">יום מכין</p>
          <PrepDay rows={feedback.prepDay} />
        </div>
      ) : null}
    </div>
  );
}
