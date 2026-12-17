"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ChevronLeft } from "lucide-react";
import { candidateGaps } from "@/modules/agam/lib/gaps";
import { candidateToneRowClass } from "@/modules/agam/lib/candidate-tone";
import { Badge } from "@/components/ds/badge";
import { STATUS_LABELS, STATUS_TONE } from "@/modules/agam/lib/stages";
import type { AgamCandidate, AgamCandidateStatus, AgamStageSummary } from "@/modules/agam/types";

const PODIUM_TONES = [
  "bg-tone-warning/20 text-tone-warning-ink ring-tone-warning/30",
  "bg-tone-neutral/30 text-tone-neutral-ink ring-tone-neutral/30",
  "bg-tone-highlight/25 text-tone-highlight-ink ring-tone-highlight/30",
];

const STATUS_DOT: Record<AgamCandidateStatus, string> = {
  pending: "bg-tone-warning",
  passed: "bg-tone-success",
  not_passed: "bg-tone-danger",
};

/** Ranked first (1..n), then unranked by name. */
export function sortByCycleRank<T extends Pick<AgamCandidate, "cycle_rank" | "full_name">>(rows: T[]): T[] {
  return [...rows].sort((a, b) => {
    if (a.cycle_rank != null && b.cycle_rank != null) return a.cycle_rank - b.cycle_rank;
    if (a.cycle_rank != null) return -1;
    if (b.cycle_rank != null) return 1;
    return a.full_name.localeCompare(b.full_name, "he");
  });
}

export function CandidateRosterTable({
  candidates,
  fromCycleId,
  stageColumnHeader,
  stageSummaries,
  stageHrefSuffix,
}: {
  candidates: AgamCandidate[];
  fromCycleId?: string | null;
  stageColumnHeader?: string | null;
  stageSummaries?: Record<string, AgamStageSummary> | null;
  stageHrefSuffix?: string | null;
}) {
  const router = useRouter();
  const hrefFor = (id: string) => {
    const params = new URLSearchParams();
    if (fromCycleId) params.set("from", fromCycleId);
    if (stageHrefSuffix) params.set("stage", stageHrefSuffix);
    const query = params.toString();
    return `/agam/candidates/${id}${query ? `?${query}` : ""}`;
  };
  const thClass = "px-3 py-2.5 text-start text-2xs font-extrabold text-text-muted first:ps-4 last:pe-4";
  const showStage = Boolean(stageColumnHeader);

  return (
    <div className="ds-card ds-table overflow-x-auto rounded-card bg-surface-1 shadow-card">
      <table className="w-full min-w-[36rem] border-collapse text-sm">
        <thead className="bg-surface-2/60">
          <tr>
            <th className={`${thClass} w-16`}>דירוג</th>
            <th className={thClass}>מועמד</th>
            <th className={thClass}>יחידה</th>
            <th className={`${thClass} w-24`}>מדד · דפ״ר</th>
            <th className={thClass}>{showStage ? stageColumnHeader : "פערים"}</th>
            <th className={`${thClass} w-24`}>סטטוס</th>
            <th className={`${thClass} w-10`} aria-label="פתיחה" />
          </tr>
        </thead>
        <tbody>
          {candidates.map((candidate) => {
            const rank = candidate.cycle_rank;
            const podium = rank != null ? PODIUM_TONES[rank - 1] : undefined;
            const gaps = candidateGaps(candidate);
            const summary = stageSummaries?.[candidate.id];
            const href = hrefFor(candidate.id);
            return (
              <tr
                key={candidate.id}
                onClick={() => router.push(href)}
                className={`group cursor-pointer transition-colors hover:bg-accent-primary/[0.04] [&:not(:first-child)]:ds-divider-t ${candidateToneRowClass(candidate.rank_color)}`}
              >
                <td className="py-3 pe-3 ps-4">
                  {rank != null ? (
                    <span
                      className={`inline-flex h-8 min-w-8 items-center justify-center rounded-xl px-1.5 text-sm font-extrabold tabular-nums ring-1 ${
                        podium ?? "bg-accent-primary/10 text-accent-primary ring-transparent"
                      }`}
                    >
                      {rank}
                    </span>
                  ) : (
                    <span className="inline-flex h-8 min-w-8 items-center justify-center text-sm font-bold text-text-muted/60">
                      –
                    </span>
                  )}
                </td>
                <td className="px-3 py-3">
                  <Link
                    href={href}
                    onClick={(event) => event.stopPropagation()}
                    className="block truncate font-extrabold text-text-primary transition group-hover:text-accent-primary"
                  >
                    {candidate.full_name}
                  </Link>
                  <span className="text-2xs font-semibold tabular-nums text-text-muted" dir="ltr">
                    {candidate.personal_number}
                  </span>
                </td>
                <td className="max-w-[10rem] truncate px-3 py-3 text-xs font-semibold text-text-secondary">
                  {candidate.command || "—"}
                </td>
                <td className="px-3 py-3 text-xs font-bold tabular-nums text-text-secondary">
                  {candidate.planning_index ?? "—"}
                  <span className="mx-1 text-text-muted/50">·</span>
                  {candidate.dapar ?? "—"}
                </td>
                <td className="px-3 py-3">
                  {showStage ? (
                    summary ? (
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-text-primary">{summary.text}</p>
                        {summary.detail ? (
                          <p className="truncate text-2xs font-semibold text-text-muted">{summary.detail}</p>
                        ) : null}
                      </div>
                    ) : (
                      <span className="text-xs text-text-muted/60">אין נתונים</span>
                    )
                  ) : gaps.length > 0 ? (
                    <ul className="flex max-w-[18rem] flex-wrap gap-1" aria-label="פערים">
                      {gaps.map((gap) => (
                        <li
                          key={gap}
                          className="inline-flex items-center gap-1 rounded-full bg-tone-warning/12 px-2 py-0.5 text-2xs font-bold text-tone-warning-ink"
                        >
                          <AlertTriangle size={11} className="shrink-0" />
                          {gap}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <span className="text-xs text-text-muted/60">—</span>
                  )}
                </td>
                <td className="px-3 py-3">
                  <Badge tone={STATUS_TONE[candidate.status] ?? "neutral"} dot>
                    {STATUS_LABELS[candidate.status]}
                  </Badge>
                </td>
                <td className="py-3 pe-4 ps-1 text-text-muted transition group-hover:text-accent-primary">
                  <ChevronLeft size={16} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
