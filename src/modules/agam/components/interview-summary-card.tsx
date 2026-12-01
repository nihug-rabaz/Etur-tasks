"use client";

import { ChevronLeft, MessagesSquare, Pencil } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Modal } from "@/components/ui/modal";
import { formatAgamDate } from "@/modules/agam/lib/date-format";
import { RECOMMENDATION_TONES } from "@/modules/agam/lib/stages";
import { secondaryButtonClass } from "@/modules/agam/lib/ui";
import type { AgamInterview, AgamQuestion } from "@/modules/agam/types";

type InterviewField = { key: string; label: string; text: string; section: string };

const PREVIEW_CHARS = 140;
const PREVIEW_LINES = 2;
const PREVIEW_MAX_FIELDS = 4;

function interviewFields(interview: AgamInterview, questions: AgamQuestion[]): InterviewField[] {
  const data = interview.interview_data ?? {};
  const known = questions
    .filter((question) => question.question_type === "interview")
    .sort((a, b) => (a.section_number - b.section_number) || (a.sort_order - b.sort_order))
    .map((question) => ({
      key: question.field_key,
      label: question.question_text,
      section: question.section_name || "ראיון",
    }));
  const knownKeys = new Set(known.map((field) => field.key));
  const extra = Object.keys(data)
    .filter((key) => !knownKeys.has(key))
    .map((key) => ({ key, label: key, section: "פרטים נוספים" }));
  const fields = [...known, ...extra]
    .map((field) => ({ ...field, text: String(data[field.key] ?? "").trim() }))
    .filter((field) => field.text !== "");
  const assessment = interview.evaluator_assessment?.trim();
  if (assessment) {
    fields.push({
      key: "evaluator_assessment",
      label: "התרשמות והערכת המעריך",
      text: assessment,
      section: "התרשמות והערכת המעריך",
    });
  }
  return fields;
}

function groupBySection(fields: InterviewField[]): Array<{ section: string; items: InterviewField[] }> {
  const map = new Map<string, InterviewField[]>();
  for (const field of fields) {
    const list = map.get(field.section) ?? [];
    list.push(field);
    map.set(field.section, list);
  }
  return Array.from(map.entries()).map(([section, items]) => ({ section, items }));
}

function isLong(text: string): boolean {
  return text.length > PREVIEW_CHARS || text.split("\n").length > PREVIEW_LINES;
}

function RecommendationPill({ value }: { value: string | null }) {
  if (!value) return null;
  return (
    <span
      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
        RECOMMENDATION_TONES[value] ?? "bg-surface-1 text-text-secondary"
      }`}
    >
      {value}
    </span>
  );
}

/** Interview preview in the candidate file; full answers open in a sectioned modal. */
export function InterviewSummaryCard({
  interview,
  questions,
  candidateId,
  canEdit = false,
}: {
  interview: AgamInterview;
  questions: AgamQuestion[];
  candidateId: string;
  canEdit?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const fields = interviewFields(interview, questions);
  const assessmentField = fields.find((field) => field.key === "evaluator_assessment");
  const questionFields = fields.filter((field) => field.key !== "evaluator_assessment");
  const previewFields = assessmentField
    ? [assessmentField, ...questionFields.slice(0, PREVIEW_MAX_FIELDS - 1)]
    : questionFields.slice(0, PREVIEW_MAX_FIELDS);
  const hasMore = fields.length > previewFields.length || previewFields.some((field) => isLong(field.text));
  const grouped = groupBySection(fields);
  const evaluator = interview.evaluator_name ?? "מעריך";

  return (
    <>
      <article className="rounded-xl bg-surface-2/70 px-3.5 py-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-text-primary">{evaluator}</p>
            <p className="text-[11px] text-text-muted">{formatAgamDate(interview.created_at)}</p>
          </div>
          <RecommendationPill value={interview.recommendation} />
        </div>

        {previewFields.length > 0 ? (
          <dl className="mt-2.5 space-y-2">
            {previewFields.map((field) => (
              <div key={field.key}>
                <dt className="text-[11px] font-bold text-text-muted">{field.label}</dt>
                <dd className="mt-0.5 line-clamp-2 whitespace-pre-line text-xs leading-relaxed text-text-primary">
                  {field.text}
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="mt-2 text-xs text-text-muted">לא הוזנו פרטים בראיון</p>
        )}

        {hasMore ? (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="mt-2.5 inline-flex items-center gap-1 text-xs font-bold text-accent-primary transition hover:underline"
          >
            {fields.length > previewFields.length
              ? `הצגת כל הראיון (${fields.length} שדות)`
              : "לחצו לעוד פרטים…"}
            <ChevronLeft size={13} />
          </button>
        ) : null}
      </article>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={`ראיון — ${evaluator}`}
        subtitle={formatAgamDate(interview.created_at)}
        icon={<MessagesSquare size={18} />}
        size="lg"
        footer={
          canEdit ? (
            <Link href={`/agam/candidates/${candidateId}/interview?interviewId=${interview.id}`} className={secondaryButtonClass}>
              <Pencil size={14} />
              עריכת הראיון
            </Link>
          ) : null
        }
      >
        <div className="space-y-5">
          {interview.recommendation ? (
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-surface-2/60 px-4 py-3">
              <span className="text-sm font-bold text-text-secondary">המלצה</span>
              <RecommendationPill value={interview.recommendation} />
            </div>
          ) : null}
          {grouped.map((group) => (
            <div key={group.section} className="space-y-2.5">
              <h3 className="text-xs font-extrabold tracking-wide text-accent-primary">{group.section}</h3>
              <div className="space-y-2.5">
                {group.items.map((field) => (
                  <section key={field.key} className="rounded-2xl bg-surface-2/60 px-4 py-3">
                    <h4 className="text-[13px] font-extrabold text-text-primary">{field.label}</h4>
                    <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-7 text-text-secondary">
                      {field.text}
                    </p>
                  </section>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Modal>
    </>
  );
}
