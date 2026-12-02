"use client";

import { useState, type ComponentType, type ReactNode } from "react";
import { Check, ChevronLeft, ClipboardCheck, GraduationCap, MessageSquareText, Quote, X } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { caseCardClass } from "@/modules/agam/components/case-file-kit";
import { formatAgamDate } from "@/modules/agam/lib/date-format";
import type {
  CandidateFeedback,
  CandidateFeedbackItem,
} from "@/modules/agam/services/candidate-me.service";

type TabKey = "selection" | "prep";

function PassBadge({ value }: { value: boolean | null }) {
  if (value == null) return null;
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
        value
          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-200"
          : "bg-rose-500/15 text-rose-700 dark:text-rose-200"
      }`}
    >
      {value ? <Check size={12} strokeWidth={3} /> : <X size={12} strokeWidth={3} />}
      {value ? "עברת" : "לא עברת"}
    </span>
  );
}

function EvaluatorHead({
  name,
  date,
  right,
}: {
  name: string | null;
  date: string;
  right?: ReactNode;
}) {
  const display = name?.trim() || "מעריך";
  return (
    <div className="flex items-center gap-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-violet-500/15 text-base font-extrabold text-violet-700 dark:text-violet-200">
        {display.charAt(0)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-extrabold leading-tight text-text-primary">{display}</p>
        <p className="mt-0.5 text-xs font-medium text-text-muted">{formatAgamDate(date)}</p>
      </div>
      {right}
    </div>
  );
}

/** Big score with a thin progress bar. */
function ScoreHero({
  label,
  value,
  max,
  caption,
}: {
  label: string;
  value: number;
  max: number;
  caption?: string;
}) {
  const percent = Math.max(4, Math.min(100, Math.round((value / max) * 100)));
  return (
    <div className="rounded-2xl bg-gradient-to-br from-violet-500/[0.10] to-sky-500/[0.08] px-4 py-3.5">
      <div className="flex items-end justify-between gap-3">
        <p className="text-xs font-bold text-text-secondary">{label}</p>
        <p className="text-3xl font-extrabold leading-none tabular-nums text-text-primary" dir="ltr">
          {value}
          <span className="text-sm font-bold text-text-muted">/{max}</span>
        </p>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-1/80">
        <div className="h-full rounded-full bg-violet-500" style={{ width: `${percent}%` }} />
      </div>
      {caption ? <p className="mt-2 text-[11px] font-medium text-text-muted">{caption}</p> : null}
    </div>
  );
}

/** 1–5 dots. */
function Dots({ value }: { value: number }) {
  return (
    <span className="flex items-center gap-1" dir="ltr" aria-label={`${value} מתוך 5`}>
      {[1, 2, 3, 4, 5].map((step) => (
        <span
          key={step}
          className={`h-2 w-5 rounded-full ${step <= value ? "bg-violet-500" : "bg-surface-2"}`}
        />
      ))}
    </span>
  );
}

function Note({ children, tone = "plain" }: { children: string; tone?: "plain" | "highlight" }) {
  return (
    <p
      className={`whitespace-pre-wrap break-words text-[14px] leading-relaxed text-text-primary ${
        tone === "highlight" ? "" : "border-s-2 border-violet-500/30 ps-3"
      }`}
    >
      {children}
    </p>
  );
}

function Callout({ title, children }: { title: string; children: string }) {
  return (
    <div className="rounded-2xl bg-amber-500/[0.09] px-4 py-3.5 dark:bg-amber-500/10">
      <p className="mb-1.5 flex items-center gap-1.5 text-xs font-extrabold text-amber-800 dark:text-amber-200">
        <Quote size={13} />
        {title}
      </p>
      <Note tone="highlight">{children}</Note>
    </div>
  );
}

function CriterionRow({ item, max }: { item: CandidateFeedbackItem; max: number }) {
  return (
    <li className="rounded-2xl bg-surface-2/60 px-3.5 py-3">
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 text-sm font-extrabold text-text-primary">{item.label}</p>
        {item.score != null ? (
          max === 5 ? (
            <Dots value={item.score} />
          ) : (
            <span className="shrink-0 text-base font-extrabold tabular-nums text-text-primary" dir="ltr">
              {item.score}
              <span className="text-[11px] font-bold text-text-muted">/{max}</span>
            </span>
          )
        ) : null}
      </div>
      {max !== 5 && item.score != null ? (
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-1/80">
          <div
            className="h-full rounded-full bg-violet-500"
            style={{ width: `${Math.min(100, Math.round((item.score / max) * 100))}%` }}
          />
        </div>
      ) : null}
      {item.feedback ? (
        <div className="mt-2.5">
          <Note>{item.feedback}</Note>
        </div>
      ) : null}
    </li>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl bg-surface-2/50 px-4 py-8 text-center">
      <MessageSquareText size={22} className="text-text-muted" />
      <p className="text-sm font-semibold text-text-muted">{text}</p>
    </div>
  );
}

function SelectionDay({ data }: { data: CandidateFeedback["selectionDay"] }) {
  if (data.evaluations.length === 0 && data.interviews.length === 0) {
    return <EmptyState text="עדיין לא נרשם משוב מיום המיונים. ברגע שיתווסף, הוא יופיע כאן." />;
  }
  return (
    <div className="space-y-4">
      {data.evaluations.map((row) => (
        <article key={row.id} className="space-y-3.5 rounded-3xl bg-surface-1 p-3.5 shadow-[0_0_0_1px_rgba(22,24,29,0.06)] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.08)]">
          <EvaluatorHead name={row.evaluator_name} date={row.date} right={<PassBadge value={row.passed} />} />
          {row.final_score != null ? (
            <ScoreHero
              label="ציון סופי"
              value={row.final_score}
              max={100}
              caption={row.weighted_score != null ? `ציון משוקלל: ${row.weighted_score}` : undefined}
            />
          ) : null}
          {row.criteria.length > 0 ? (
            <div>
              <p className="mb-2 text-[11px] font-extrabold text-text-muted">הערכה לפי קריטריונים</p>
              <ul className="space-y-2">
                {row.criteria.map((item) => (
                  <CriterionRow key={item.key} item={item} max={5} />
                ))}
              </ul>
            </div>
          ) : null}
          {row.final_feedback ? <Callout title="סיכום המעריך">{row.final_feedback}</Callout> : null}
        </article>
      ))}

      {data.interviews.map((row) => (
        <article key={row.id} className="space-y-3.5 rounded-3xl bg-surface-1 p-3.5 shadow-[0_0_0_1px_rgba(22,24,29,0.06)] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.08)]">
          <EvaluatorHead
            name={row.evaluator_name}
            date={row.date}
            right={
              <span className="shrink-0 rounded-full bg-sky-500/15 px-2.5 py-1 text-[11px] font-extrabold text-sky-700 dark:text-sky-200">
                ראיון
              </span>
            }
          />
          {row.recommendation ? (
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-surface-2/60 px-3.5 py-3">
              <span className="text-xs font-bold text-text-secondary">המלצת המראיין</span>
              <span className="text-sm font-extrabold text-text-primary">{row.recommendation}</span>
            </div>
          ) : null}
          {row.assessment ? <Callout title="התרשמות המראיין">{row.assessment}</Callout> : null}
          {row.notes.map((section) => (
            <div key={section.section}>
              <p className="mb-2 text-[11px] font-extrabold text-text-muted">{section.section}</p>
              <ul className="space-y-2">
                {section.items.map((item) => (
                  <li key={item.label} className="rounded-2xl bg-surface-2/60 px-3.5 py-3">
                    <p className="text-xs font-bold text-text-muted">{item.label}</p>
                    <p className="mt-1 whitespace-pre-wrap break-words text-[14px] leading-relaxed text-text-primary">
                      {item.text}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </article>
      ))}
    </div>
  );
}

function PrepDay({ rows }: { rows: CandidateFeedback["prepDay"] }) {
  if (rows.length === 0) {
    return <EmptyState text="עדיין לא נרשם משוב מהיום המכין. ברגע שיתווסף, הוא יופיע כאן." />;
  }
  return (
    <div className="space-y-4">
      {rows.map((row) => (
        <article key={row.id} className="space-y-3.5 rounded-3xl bg-surface-1 p-3.5 shadow-[0_0_0_1px_rgba(22,24,29,0.06)] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.08)]">
          <EvaluatorHead name={row.evaluator_name} date={row.date} right={<PassBadge value={row.passed} />} />
          {row.average != null ? <ScoreHero label="ממוצע הציונים" value={row.average} max={100} /> : null}
          {row.items.length > 0 ? (
            <ul className="space-y-2">
              {row.items.map((item) => (
                <CriterionRow key={item.key} item={item} max={100} />
              ))}
            </ul>
          ) : null}
          {row.general_impression ? <Callout title="התרשמות כללית">{row.general_impression}</Callout> : null}
        </article>
      ))}
    </div>
  );
}

function FeedbackTile({
  icon: Icon,
  title,
  count,
  emptyText,
  tone,
  onClick,
}: {
  icon: ComponentType<{ size?: number; className?: string }>;
  title: string;
  count: number;
  emptyText: string;
  tone: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`${caseCardClass} group flex w-full items-center gap-3.5 px-4 py-3.5 text-start transition active:scale-[0.99] hover:brightness-[0.99]`}
    >
      <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${tone}`}>
        <Icon size={22} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-base font-extrabold text-text-primary">{title}</span>
        <span className="block truncate text-xs font-semibold text-text-muted">
          {count > 0 ? (count === 1 ? "משוב אחד זמין לצפייה" : `${count} משובים זמינים לצפייה`) : emptyText}
        </span>
      </span>
      {count > 0 ? (
        <span className="rounded-full bg-violet-500/15 px-2 py-0.5 text-[11px] font-extrabold tabular-nums text-violet-700 dark:text-violet-200">
          {count}
        </span>
      ) : null}
      <ChevronLeft size={18} className="shrink-0 text-text-muted transition group-hover:-translate-x-0.5" />
    </button>
  );
}

/** Two entry buttons ("יום מיונים" / "יום מכין"), each opening the written feedback in a modal. */
export function CandidateFeedbackCard({ feedback }: { feedback: CandidateFeedback }) {
  const [open, setOpen] = useState<TabKey | null>(null);
  const selectionCount = feedback.selectionDay.evaluations.length + feedback.selectionDay.interviews.length;
  const prepCount = feedback.prepDay.length;

  return (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <FeedbackTile
          icon={ClipboardCheck}
          title="יום מיונים"
          count={selectionCount}
          emptyText="עדיין אין משוב"
          tone="bg-violet-500/15 text-violet-700 dark:text-violet-200"
          onClick={() => setOpen("selection")}
        />
        <FeedbackTile
          icon={GraduationCap}
          title="יום מכין"
          count={prepCount}
          emptyText="עדיין אין משוב"
          tone="bg-sky-500/15 text-sky-700 dark:text-sky-200"
          onClick={() => setOpen("prep")}
        />
      </div>

      <Modal
        open={open === "selection"}
        onClose={() => setOpen(null)}
        title="יום מיונים"
        subtitle="מה שהמעריכים כתבו עליכם"
        size="md"
        icon={
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-violet-500/15 text-violet-700 dark:text-violet-200">
            <ClipboardCheck size={20} />
          </span>
        }
      >
        <SelectionDay data={feedback.selectionDay} />
      </Modal>
      <Modal
        open={open === "prep"}
        onClose={() => setOpen(null)}
        title="יום מכין"
        subtitle="מה שהמעריכים כתבו עליכם"
        size="md"
        icon={
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-700 dark:text-sky-200">
            <GraduationCap size={20} />
          </span>
        }
      >
        <PrepDay rows={feedback.prepDay} />
      </Modal>
    </>
  );
}
