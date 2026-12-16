"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import {
  Archive,
  AlertTriangle,
  Award,
  CalendarCheck,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Gavel,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { agamFetch } from "@/modules/agam/lib/agam-fetch";
import {
  buildCandidateListExportColumns,
  buildCandidateListExportRow,
  buildTrackingTableRow,
  TRACKING_TABLE_COLUMNS,
  downloadExcel,
} from "@/modules/agam/lib/csv";
import type { AgamQuestion } from "@/modules/agam/types";
import { STAGE_VIEWS, STATUS_LABELS, STATUS_TONE } from "@/modules/agam/lib/stages";
import {
  Avatar,
  Badge,
  Button,
  ButtonLink,
  Card,
  EmptyState,
  SearchField,
  Tabs,
  buttonClass,
} from "@/components/ds";
import type { AgamCandidate, AgamStageKey, AgamStageSummary } from "@/modules/agam/types";

const RANK_COLOR_LABELS: Record<string, string> = {
  green: "ירוק",
  orange: "כתום",
  red: "אדום",
};

const ghostIconClass = buttonClass({ variant: "ghost", size: "icon-sm" });

const ghostDangerClass = buttonClass({
  variant: "ghost",
  size: "icon-sm",
  className: "hover:bg-tone-danger-soft hover:text-tone-danger-ink",
});

export function AgamCandidatesTable({
  candidates,
  isRamad,
  isAdmin,
  showArchived,
  onChanged,
}: {
  candidates: AgamCandidate[];
  isRamad: boolean;
  isAdmin: boolean;
  showArchived: boolean;
  onChanged: () => void;
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [stageView, setStageView] = useState<AgamStageKey | "overview">("overview");
  const [summaryCache, setSummaryCache] = useState<
    Partial<Record<AgamStageKey, Record<string, AgamStageSummary>>>
  >({});
  const [loadingSummary, setLoadingSummary] = useState(false);
  const loadedStages = useRef(new Set<AgamStageKey>());

  const loadStage = async (stage: AgamStageKey) => {
    if (loadedStages.current.has(stage)) return;
    loadedStages.current.add(stage);
    setLoadingSummary(true);
    try {
      const data = await agamFetch<{ map: Record<string, AgamStageSummary> }>(
        `/api/agam/stage-summaries?stage=${stage}`,
      );
      setSummaryCache((prev) => ({ ...prev, [stage]: data.map ?? {} }));
    } catch {
      loadedStages.current.delete(stage);
      toast.error("טעינת סיכומי השלב נכשלה");
    } finally {
      setLoadingSummary(false);
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return candidates.filter((row) => {
      const matchesQuery =
        !q ||
        row.full_name.toLowerCase().includes(q) ||
        row.personal_number.toLowerCase().includes(q) ||
        (row.cycle_name ?? "").toLowerCase().includes(q);
      const matchesStatus = status === "all" || row.status === status;
      return matchesQuery && matchesStatus;
    });
  }, [candidates, query, status]);

  const activeView = STAGE_VIEWS.find((view) => view.key === stageView);

  const statusCounts = useMemo(() => {
    const counts = { all: candidates.length, pending: 0, passed: 0, not_passed: 0 };
    for (const row of candidates) {
      if (row.status === "pending") counts.pending += 1;
      else if (row.status === "passed") counts.passed += 1;
      else if (row.status === "not_passed") counts.not_passed += 1;
    }
    return counts;
  }, [candidates]);

  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      <Card className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <SearchField
            className="w-full lg:max-w-sm"
            placeholder="חיפוש לפי שם, מספר אישי או מחזור"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <div className="flex flex-wrap items-center gap-2">
            {isRamad ? (
              <>
                <ButtonLink href={showArchived ? "/agam/candidates" : "/agam/candidates/archive"} icon={<Archive size={15} />}>
                  {showArchived ? "פעילים" : "ארכיון"}
                </ButtonLink>
                <Button
                  icon={<FileSpreadsheet size={15} />}
                  onClick={() => {
                    void (async () => {
                      try {
                        const { questions } = await agamFetch<{ questions: AgamQuestion[] }>(
                          "/api/agam/questions",
                        );
                        const questionnaireKeys = [
                          ...new Set(
                            filtered.flatMap((row) =>
                              Object.keys((row.questionnaire_data ?? {}) as Record<string, unknown>),
                            ),
                          ),
                        ];
                        const columns = buildCandidateListExportColumns(questions ?? [], questionnaireKeys);
                        const rows = filtered.map((candidate) =>
                          buildCandidateListExportRow(candidate, questionnaireKeys),
                        );
                        downloadExcel(
                          `candidates_${new Date().toISOString().slice(0, 10)}.xlsx`,
                          rows,
                          columns,
                        );
                      } catch {
                        toast.error("ייצוא לאקסל נכשל");
                      }
                    })();
                  }}
                >
                  ייצוא
                </Button>
                <Button
                  icon={<FileSpreadsheet size={15} />}
                  title="מספר אישי, שם, פערים, מפקד, פז״ם, קה״ס, מדד תכנוני, דפ״ר, ת״ש, כ״מ"
                  onClick={() => {
                    try {
                      downloadExcel(
                        `טבלת_מעקב_${new Date().toISOString().slice(0, 10)}.xlsx`,
                        filtered.map(buildTrackingTableRow),
                        TRACKING_TABLE_COLUMNS,
                      );
                    } catch {
                      toast.error("ייצוא טבלת המעקב נכשל");
                    }
                  }}
                >
                  טבלת מעקב
                </Button>
              </>
            ) : null}
          </div>
        </div>

        <Tabs
          label="סינון לפי סטטוס"
          variant="underline"
          size="sm"
          value={status}
          onChange={setStatus}
          className="ds-divider-t pt-3"
          items={[
            { key: "all", label: "הכל", count: statusCounts.all },
            { key: "pending", label: STATUS_LABELS.pending, count: statusCounts.pending },
            { key: "passed", label: STATUS_LABELS.passed, count: statusCounts.passed },
            { key: "not_passed", label: STATUS_LABELS.not_passed, count: statusCounts.not_passed },
          ]}
        />
      </Card>

      <Card padding="none" className="overflow-hidden">
        <div className="ds-divider-b px-4 py-3 sm:px-5">
          <Tabs
            label="תצוגת שלב"
            value={stageView}
            size="sm"
            onChange={(key) => {
              setStageView(key as AgamStageKey | "overview");
              if (key !== "overview") void loadStage(key as AgamStageKey);
            }}
            items={[
              { key: "overview", label: "סקירה" },
              ...STAGE_VIEWS.map((stage) => ({ key: stage.key, label: stage.label })),
            ]}
          />
        </div>

        <div className="p-4 sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-text-muted">
              {filtered.length} מועמדים
              {activeView ? ` · ${activeView.columnHeader}` : ""}
              {loadingSummary ? " · טוען…" : ""}
            </p>
          </div>

          {filtered.length === 0 ? (
            <EmptyState icon={Users} title="לא נמצאו מועמדים" hint="נסו לשנות חיפוש או סינון" />
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {filtered.map((candidate) => {
                const summary = stageView === "overview" ? null : summaryCache[stageView]?.[candidate.id];
                const exceptional =
                  (candidate.planning_index === 1 || candidate.planning_index === 2) &&
                  candidate.dapar != null &&
                  candidate.dapar < 30;

                return (
                  <article
                    key={candidate.id}
                    className="group flex flex-col rounded-card bg-surface-1 p-4 shadow-card transition hover:shadow-raised"
                  >
                    <div className="flex items-start gap-3">
                      <Avatar name={candidate.full_name} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <Link
                            href={`/agam/candidates/${candidate.id}`}
                            className="truncate text-sm font-extrabold text-text-primary transition hover:opacity-70"
                          >
                            {candidate.full_name}
                          </Link>
                          <Badge tone={STATUS_TONE[candidate.status] ?? "neutral"} dot>
                            {STATUS_LABELS[candidate.status]}
                          </Badge>
                        </div>
                        <p className="mt-1 truncate text-xs text-text-muted" dir="ltr">
                          {candidate.personal_number}
                          {candidate.phone ? ` · ${candidate.phone}` : ""}
                        </p>
                      </div>
                    </div>

                    <div className="mb-4 mt-3 space-y-1.5 text-xs">
                      <div className="flex justify-between gap-2">
                        <span className="text-text-muted">מחזור</span>
                        <span className="truncate font-semibold text-text-primary">
                          {candidate.cycle_name || "—"}
                        </span>
                      </div>
                      {candidate.rank_color ? (
                        <div className="flex justify-between gap-2">
                          <span className="text-text-muted">דירוג</span>
                          <span className="font-semibold text-text-primary">
                            {RANK_COLOR_LABELS[candidate.rank_color] ?? candidate.rank_color}
                          </span>
                        </div>
                      ) : null}
                      {exceptional ? (
                        <div className="flex items-center gap-1.5 pt-0.5 font-semibold text-text-primary">
                          <AlertTriangle size={13} className="text-tone-danger-ink" />
                          חריג
                        </div>
                      ) : null}
                      {stageView !== "overview" ? (
                        <p className="pt-1 text-xs text-text-secondary">
                          {summary ? (
                            <>
                              {summary.text}
                              {summary.detail ? (
                                <span className="ms-1 text-text-muted">{summary.detail}</span>
                              ) : null}
                            </>
                          ) : (
                            <span className="text-text-muted">אין נתונים</span>
                          )}
                        </p>
                      ) : null}
                    </div>

                    <CandidateActionBar
                      candidate={candidate}
                      canDecide={isRamad || isAdmin}
                      isRamad={isRamad}
                      isAdmin={isAdmin}
                      onChanged={onChanged}
                    />
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}

function CandidateActionBar({
  candidate,
  canDecide,
  isRamad,
  isAdmin,
  onChanged,
}: {
  candidate: AgamCandidate;
  canDecide: boolean;
  isRamad: boolean;
  isAdmin: boolean;
  onChanged: () => void;
}) {
  const actions = [
    {
      href: `/agam/candidates/${candidate.id}/evaluation`,
      label: "הערכה",
      icon: CalendarCheck,
    },
    { href: `/agam/candidates/${candidate.id}?stage=preparation_day`, label: "מכין", icon: FileText },
    { href: `/agam/candidates/${candidate.id}?stage=smach`, label: "סמ״ח", icon: Award },
    { href: `/agam/candidates/${candidate.id}?stage=documents`, label: "מסמכים", icon: FolderOpen },
    {
      href: `/agam/candidates/${candidate.id}?stage=final_decision`,
      label: "החלטה",
      icon: Gavel,
      disabled: !canDecide,
    },
  ];

  const handleExport = () => {
    void (async () => {
      try {
        const { questions } = await agamFetch<{ questions: AgamQuestion[] }>("/api/agam/questions");
        const questionnaire = (candidate.questionnaire_data ?? {}) as Record<string, unknown>;
        const questionnaireKeys = Object.keys(questionnaire);
        const columns = buildCandidateListExportColumns(questions ?? [], questionnaireKeys);
        const row = buildCandidateListExportRow(candidate, questionnaireKeys);
        downloadExcel(`${candidate.full_name}_${candidate.personal_number}.xlsx`, [row], columns);
      } catch {
        toast.error("ייצוא לאקסל נכשל");
      }
    })();
  };

  return (
    <div className="ds-divider-t mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
      <ButtonLink href={`/agam/candidates/${candidate.id}`} variant="soft" size="sm">
        פתח תיק
      </ButtonLink>

      <div className="flex flex-wrap items-center justify-end gap-0.5">
        {actions.map((action) => {
          const Icon = action.icon;
          if (action.disabled) {
            return (
              <span
                key={action.label}
                className={`${ghostIconClass} pointer-events-none opacity-25`}
                title={action.label}
                aria-label={action.label}
              >
                <Icon size={14} />
              </span>
            );
          }
          return (
            <Link
              key={action.label}
              href={action.href}
              className={ghostIconClass}
              title={action.label}
              aria-label={action.label}
            >
              <Icon size={14} />
            </Link>
          );
        })}
        <button type="button" onClick={handleExport} className={ghostIconClass} title="אקסל" aria-label="אקסל">
          <FileSpreadsheet size={14} />
        </button>
        {isRamad ? (
          <button
            type="button"
            className={ghostIconClass}
            title={candidate.archived ? "החזרה מארכיון" : "העברה לארכיון"}
            aria-label={candidate.archived ? "החזרה מארכיון" : "העברה לארכיון"}
            onClick={async () => {
              await agamFetch(`/api/agam/candidates/${candidate.id}`, {
                method: "PATCH",
                body: JSON.stringify({ archived: !candidate.archived }),
              });
              toast.success(candidate.archived ? "הוחזר מארכיון" : "הועבר לארכיון");
              onChanged();
            }}
          >
            <Archive size={14} />
          </button>
        ) : null}
        {isAdmin ? (
          <button
            type="button"
            className={ghostDangerClass}
            title="מחיקת מועמד"
            aria-label="מחיקת מועמד"
            onClick={async () => {
              if (!confirm("למחוק מועמד?")) return;
              await agamFetch(`/api/agam/candidates/${candidate.id}`, { method: "DELETE" });
              toast.success("המועמד נמחק");
              onChanged();
            }}
          >
            <Trash2 size={14} />
          </button>
        ) : null}
      </div>
    </div>
  );
}
