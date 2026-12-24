"use client";

import { useEffect, useMemo, useState, type MouseEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  CalendarClock,
  FolderKanban,
  Layers,
  Plus,
  Rocket,
  Sparkles,
  UserRound,
} from "lucide-react";
import { Drawer } from "@/components/ui/drawer";
import { AssigneeMultiSelect, type AssigneeOption } from "@/components/ui/assignee-select";
import { SubtopicMultiSelect } from "@/components/ui/subtopic-multi-select";
import { useCloseRequests } from "@/components/tasks/close-requests-context";
import { toHebrewSubtopicLabel } from "@/lib/ui/labels";
import { intersectsSubtopicIds } from "@/lib/subtopics/ids";

interface OptionItem {
  id: string;
  name: string;
}

type DovrutProjectOption = OptionItem & { campaign_id: string | null };
type DovrutConceptOption = OptionItem & { project_id: string | null; type: string };

/** A dovrut task opened from an item goes to the subtopic of the item's type. */
const DOVRUT_ITEM_SUBTOPIC: Record<string, string> = {
  article_interview: "PR",
  social_media: "Social Media",
};

interface CreateTaskDrawerProps {
  triggerLabel?: string;
  defaultSubtopicId?: string;
  defaultProjectId?: string | null;
  compact?: boolean;
  floating?: boolean;
  floatingSide?: "start" | "end";
  embedded?: boolean;
  hideTrigger?: boolean;
  iconOnly?: boolean;
  accentHex?: string;
  variant?: "tasks" | "dovrut";
  /** Dovrut only: the campaign / project / item whose screen is open. */
  dovrutContext?: { campaignId?: string; projectId?: string; conceptId?: string };
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

const fieldClass =
  "w-full rounded-2xl border border-border-weak bg-surface-2/50 px-4 py-3 text-sm text-text-primary shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] outline-none transition placeholder:text-text-muted focus:border-accent-primary/55 focus:bg-surface-1 focus:ring-2 focus:ring-accent-primary/22";

const labelClass =
  "mb-2 flex items-center gap-2 text-sm font-semibold text-text-secondary";

const cardClass =
  "rounded-2xl border border-border-weak/90 bg-surface-2/25 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]";

function FieldBlock({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div>
      <div className={labelClass}>
        {icon}
        {label}
      </div>
      {children}
    </div>
  );
}

const PRIORITY_SEGMENTS = [
  { value: "low", label: "נמוך" },
  { value: "medium", label: "בינוני" },
  { value: "high", label: "גבוה" },
] as const;

const STATUS_SEGMENTS = [
  { value: "in_progress", label: "בתהליך" },
  { value: "completed", label: "הושלמה" },
] as const;

export function CreateTaskDrawer({
  triggerLabel = "משימה חדשה",
  defaultSubtopicId,
  defaultProjectId,
  compact = false,
  floating = false,
  floatingSide = "end",
  embedded = false,
  hideTrigger = false,
  iconOnly = false,
  accentHex,
  variant = "tasks",
  dovrutContext,
  open: openProp,
  onOpenChange,
}: CreateTaskDrawerProps) {
  const router = useRouter();
  const { canClose } = useCloseRequests();
  const isDovrut = variant === "dovrut";
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const open = openProp ?? uncontrolledOpen;
  const setOpen = (next: boolean) => {
    if (openProp === undefined) setUncontrolledOpen(next);
    onOpenChange?.(next);
  };
  const [subtopics, setSubtopics] = useState<OptionItem[]>([]);
  const [projects, setProjects] = useState<Array<OptionItem & { subtopic_id: string; subtopic_ids?: string[] }>>([]);
  const [dovrutCampaigns, setDovrutCampaigns] = useState<OptionItem[]>([]);
  const [dovrutProjects, setDovrutProjects] = useState<DovrutProjectOption[]>([]);
  const [dovrutConcepts, setDovrutConcepts] = useState<DovrutConceptOption[]>([]);
  const [users, setUsers] = useState<AssigneeOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [optionsLoading, setOptionsLoading] = useState(false);
  const [optionsError, setOptionsError] = useState("");
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
  const [subtopicIds, setSubtopicIds] = useState<string[]>(defaultSubtopicId ? [defaultSubtopicId] : []);
  const [projectId, setProjectId] = useState(defaultProjectId ?? "");
  const [dovrutCampaignId, setDovrutCampaignId] = useState("");
  const [dovrutProjectId, setDovrutProjectId] = useState("");
  const [dovrutConceptId, setDovrutConceptId] = useState("");
  const [assignedToIds, setAssignedToIds] = useState<string[]>([]);
  const [dueDate, setDueDate] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("medium");
  const [status, setStatus] = useState("in_progress");

  const contextCampaignId = dovrutContext?.campaignId ?? "";
  const contextProjectId = dovrutContext?.projectId ?? "";
  const contextConceptId = dovrutContext?.conceptId ?? "";

  useEffect(() => {
    if (!open || !isDovrut) return;
    setDovrutCampaignId(contextCampaignId);
    setDovrutProjectId(contextProjectId);
    setDovrutConceptId(contextConceptId);
  }, [open, isDovrut, contextCampaignId, contextProjectId, contextConceptId]);

  useEffect(() => {
    if (!open) return;
    const loadOptions = async () => {
      setOptionsLoading(true);
      setOptionsError("");
      try {
        const response = await fetch("/api/create-options", { credentials: "include" });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          const message =
            response.status === 403
              ? "החשבון ממתין לאישור מנהל"
              : typeof data.error === "string"
                ? data.error
                : "לא הצלחנו לטעון אפשרויות ליצירת משימה";
          setSubtopics([]);
          setProjects([]);
          setUsers([]);
          setOptionsError(message);
          return;
        }
        const nextSubtopics = data.subtopics ?? [];
        const nextProjects = data.projects ?? [];
        setSubtopics(nextSubtopics);
        setProjects(nextProjects);
        const nextUsers: AssigneeOption[] = (data.users ?? []).map(
          (u: { id: string; name: string; avatar?: string | null }) => ({
            id: u.id,
            name: u.name,
            avatar: u.avatar ?? null,
          }),
        );
        setUsers(nextUsers);
        const currentUserId = typeof data.currentUserId === "string" ? data.currentUserId : null;
        if (currentUserId && nextUsers.some((user) => user.id === currentUserId)) {
          setAssignedToIds((current) => (current.length > 0 ? current : [currentUserId]));
        }
        if (nextSubtopics.length === 0) {
          setOptionsError("אין תת-נושאים זמינים. פנה למנהל להקצות הרשאות.");
          return;
        }
        setSubtopicIds((current) => {
          const valid = current.filter((id) => nextSubtopics.some((item: OptionItem) => item.id === id));
          if (valid.length > 0) return valid;
          if (defaultSubtopicId && nextSubtopics.some((item: OptionItem) => item.id === defaultSubtopicId)) {
            return [defaultSubtopicId];
          }
          // Dovrut: set by the item, or chosen by hand.
          if (isDovrut) return [];
          return nextSubtopics[0] ? [nextSubtopics[0].id] : [];
        });

        if (isDovrut) {
          const [campaignsRes, projectsRes, conceptsRes] = await Promise.all([
            fetch("/api/dovrut/campaigns"),
            fetch("/api/dovrut/projects"),
            fetch("/api/dovrut/concepts"),
          ]);
          const campaignsData = campaignsRes.ok ? await campaignsRes.json() : { campaigns: [] };
          const projectsData = projectsRes.ok ? await projectsRes.json() : { projects: [] };
          const conceptsData = conceptsRes.ok ? await conceptsRes.json() : { concepts: [] };
          setDovrutCampaigns(
            (campaignsData.campaigns ?? []).map((item: { id: string; name: string }) => ({
              id: item.id,
              name: item.name,
            })),
          );
          setDovrutProjects(
            (projectsData.projects ?? []).map(
              (item: { id: string; name: string; campaign_id?: string | null }) => ({
                id: item.id,
                name: item.name,
                campaign_id: item.campaign_id ?? null,
              }),
            ),
          );
          setDovrutConcepts(
            (conceptsData.concepts ?? conceptsData.items ?? []).map(
              (item: { id: string; name: string; project_id?: string | null; type: string }) => ({
                id: item.id,
                name: item.name,
                project_id: item.project_id ?? null,
                type: item.type,
              }),
            ),
          );
        }
      } finally {
        setOptionsLoading(false);
      }
    };
    void loadOptions();
  }, [open, defaultSubtopicId, isDovrut]);

  const filteredProjects = useMemo(
    () =>
      projects.filter((item) => {
        const linkedIds = item.subtopic_ids?.length ? item.subtopic_ids : [item.subtopic_id];
        return intersectsSubtopicIds(linkedIds, subtopicIds);
      }),
    [projects, subtopicIds],
  );

  const filteredDovrutProjects = useMemo(() => {
    if (!dovrutCampaignId) return dovrutProjects;
    return dovrutProjects.filter((item) => item.campaign_id === dovrutCampaignId);
  }, [dovrutProjects, dovrutCampaignId]);

  const filteredDovrutConcepts = useMemo(() => {
    if (!dovrutProjectId) return dovrutConcepts;
    return dovrutConcepts.filter((item) => item.project_id === dovrutProjectId);
  }, [dovrutConcepts, dovrutProjectId]);

  const handleSubtopicIdsChange = (nextIds: string[]) => {
    setSubtopicIds(nextIds);
    if (!projectId) return;
    const selectedProject = projects.find((item) => item.id === projectId);
    if (!selectedProject) {
      setProjectId("");
      return;
    }
    const linkedIds = selectedProject.subtopic_ids?.length
      ? selectedProject.subtopic_ids
      : [selectedProject.subtopic_id];
    if (!intersectsSubtopicIds(linkedIds, nextIds)) {
      setProjectId("");
    }
  };

  const handleDovrutCampaignChange = (nextId: string) => {
    setDovrutCampaignId(nextId);
    if (!nextId) return;
    const project = dovrutProjects.find((item) => item.id === dovrutProjectId);
    if (project && project.campaign_id && project.campaign_id !== nextId) {
      setDovrutProjectId("");
      setDovrutConceptId("");
    }
  };

  const handleDovrutProjectChange = (nextId: string) => {
    setDovrutProjectId(nextId);
    setDovrutConceptId("");
    if (!nextId) return;
    const project = dovrutProjects.find((item) => item.id === nextId);
    if (project?.campaign_id) setDovrutCampaignId(project.campaign_id);
  };

  const handleDovrutConceptChange = (nextId: string) => {
    setDovrutConceptId(nextId);
    if (!nextId) return;
    const concept = dovrutConcepts.find((item) => item.id === nextId);
    if (!concept) return;
    setDovrutProjectId(concept.project_id ?? "");
    const project = dovrutProjects.find((item) => item.id === concept.project_id);
    if (project?.campaign_id) setDovrutCampaignId(project.campaign_id);
  };

  const dovrutLinkName = isDovrut
    ? (dovrutConcepts.find((item) => item.id === dovrutConceptId) ??
        dovrutProjects.find((item) => item.id === dovrutProjectId) ??
        dovrutCampaigns.find((item) => item.id === dovrutCampaignId))?.name
    : undefined;
  const fullTitle = dovrutLinkName ? `${dovrutLinkName}: ${title.trim()}` : title;

  const dovrutItem = isDovrut
    ? dovrutConcepts.find((item) => item.id === dovrutConceptId)
    : undefined;
  // Undefined when there is no item, or when the user has no access to that subtopic.
  const itemSubtopic = dovrutItem
    ? subtopics.find((item) => item.name.trim() === DOVRUT_ITEM_SUBTOPIC[dovrutItem.type])
    : undefined;
  const submittedSubtopicIds = itemSubtopic ? [itemSubtopic.id] : subtopicIds;

  const handleSubmit = async () => {
    setError("");
    if (!title.trim()) {
      setError("שם משימה הוא שדה חובה");
      return;
    }
    if (submittedSubtopicIds.length === 0) {
      setError("יש לבחור לפחות תת-נושא אחד");
      return;
    }
    setLoading(true);
    const response = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: fullTitle,
        subtopicIds: submittedSubtopicIds,
        projectId: isDovrut ? null : projectId || null,
        assignedToIds,
        dueDate: dueDate || null,
        description: description || null,
        priority,
        status: isDovrut ? "in_progress" : status,
        origin: isDovrut ? "dovrut" : "tasks",
        dovrutCampaignId: isDovrut ? dovrutCampaignId || null : null,
        dovrutProjectId: isDovrut ? dovrutProjectId || null : null,
        dovrutConceptId: isDovrut ? dovrutConceptId || null : null,
      }),
    });
    setLoading(false);
    if (!response.ok) {
      setError("לא הצלחנו ליצור משימה, נסה שוב");
      return;
    }
    toast.success("המשימה נוצרה בהצלחה");
    setOpen(false);
    setTitle("");
    setDescription("");
    setDovrutCampaignId("");
    setDovrutProjectId("");
    setDovrutConceptId("");
    if (isDovrut) setSubtopicIds([]);
    router.refresh();
  };

  const openDrawer = (event?: MouseEvent) => {
    event?.stopPropagation();
    if (defaultSubtopicId) setSubtopicIds([defaultSubtopicId]);
    if (defaultProjectId && !isDovrut) setProjectId(defaultProjectId);
    setAssignedToIds([]);
    setOpen(true);
  };

  const drawerHeader = (
    <div className="relative overflow-hidden rounded-2xl border border-border-weak bg-gradient-to-br from-accent-primary/18 via-surface-2/35 to-accent-cyan/14 p-5 shadow-[0_12px_40px_rgba(79,70,229,0.14)] dark:shadow-[0_12px_48px_rgba(91,140,255,0.18)]">
      <div className="pointer-events-none absolute -left-10 -top-6 h-36 w-36 rounded-full bg-accent-secondary/30 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-12 -right-6 h-40 w-40 rounded-full bg-accent-cyan/25 blur-3xl" />
      <div className="relative flex items-start gap-4">
        <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/15 bg-gradient-to-br from-accent-primary to-accent-cyan text-white shadow-[0_8px_28px_rgba(79,70,229,0.45)]">
          <Rocket size={22} strokeWidth={2} />
        </span>
        <div className="min-w-0 space-y-1.5">
          <p className="text-xs font-semibold text-accent-primary">
            {isDovrut ? "משימת דוברות" : "יצירה מהירה"}
          </p>
          <h2 className="text-xl font-bold leading-tight text-text-primary sm:text-2xl">
            {isDovrut ? "משימה חדשה בדוברות" : "משימה חדשה במערכת"}
          </h2>
          <p className="text-sm leading-relaxed text-text-secondary">
            {isDovrut
              ? "המשימה תופיע גם באפליקציית המשימות, תחת דוברות. אפשר לשייך לקמפיין, לפרויקט או לאייטם."
              : "הגדירו כותרת, שיוך ופרויקט — והמשימה תופיע בלוח מיד."}
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {hideTrigger ? null : iconOnly ? (
        <button
          type="button"
          onClick={openDrawer}
          title="משימה חדשה בפרויקט"
          aria-label="משימה חדשה בפרויקט"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border-weak bg-surface-1/90 text-text-secondary transition hover:border-accent-primary/55 hover:bg-accent-primary/10 hover:text-accent-primary"
        >
          <Plus size={15} strokeWidth={2.25} />
        </button>
      ) : (
        <button
          type="button"
          dir={isDovrut ? "rtl" : undefined}
          onClick={() => openDrawer()}
          style={
            accentHex
              ? { backgroundColor: accentHex, boxShadow: `0 12px 28px -8px ${accentHex}` }
              : undefined
          }
          className={
            floating && !embedded
              ? `fixed bottom-6 z-[60] inline-flex w-fit items-center gap-2 rounded-full px-5 py-3 text-sm font-bold text-white shadow-[0_12px_30px_-8px_rgba(251,146,60,0.6)] transition hover:brightness-105 hover:scale-[1.03] ${
                  floatingSide === "start" ? "[inset-inline-start:1.5rem]" : "[inset-inline-end:1.5rem]"
                } ${accentHex ? "" : "bg-accent-orange"}`
              : floating && embedded
                ? `inline-flex w-fit items-center gap-2 rounded-full px-5 py-3 text-sm font-bold text-white shadow-[0_12px_30px_-8px_rgba(251,146,60,0.6)] transition hover:brightness-105 hover:scale-[1.03] ${
                    accentHex ? "" : "bg-accent-orange"
                  }`
              : compact
                ? `inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-3 py-2.5 text-sm font-bold text-white shadow-[0_10px_24px_-8px_rgba(251,146,60,0.55)] transition hover:brightness-105 hover:scale-[1.02] sm:px-5 ${accentHex ? "" : "bg-accent-orange"}`
                : `inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold text-white shadow-[0_10px_24px_-8px_rgba(251,146,60,0.55)] transition hover:brightness-105 hover:scale-[1.02] ${accentHex ? "" : "bg-accent-orange"}`
          }
        >
          {isDovrut ? (
            <>
              <span>{triggerLabel}</span>
              <Plus size={16} />
            </>
          ) : (
            <>
              <Plus size={16} />
              <span className={compact ? "hidden sm:inline" : undefined}>{triggerLabel}</span>
            </>
          )}
        </button>
      )}

      <Drawer open={open} onClose={() => setOpen(false)} customHeader={drawerHeader}>
        <div className="space-y-5">
          <FieldBlock icon={<Layers size={14} className="text-accent-primary" />} label="שם המשימה">
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              onKeyDown={(event) => event.key === "Enter" && void handleSubmit()}
              placeholder="למשל: סיכום פגישה, אישור חומרים, מעקב אחר ספק…"
              className={`${fieldClass} text-base font-medium`}
            />
            {dovrutLinkName ? (
              <p className="mt-1.5 break-words text-xs text-text-secondary">
                תישמר בשם: {dovrutLinkName}: {title.trim() || "…"}
              </p>
            ) : null}
          </FieldBlock>

          <div className={cardClass}>
            <p className="mb-3 text-sm font-semibold text-text-secondary">
              {isDovrut ? "שיוך בדוברות (אופציונלי)" : "איפה זה יושב"}
            </p>
            {optionsLoading ? (
              <p className="mb-3 text-sm text-text-secondary">טוען אפשרויות…</p>
            ) : null}
            {optionsError ? (
              <div className="mb-3 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-200">
                {optionsError}
              </div>
            ) : null}

            {isDovrut ? (
              <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(12rem,16rem)] lg:items-start">
                <div className="grid gap-3">
                  <FieldBlock icon={<FolderKanban size={14} className="text-accent-cyan" />} label="קמפיין">
                    <select
                      value={dovrutCampaignId}
                      onChange={(event) => handleDovrutCampaignChange(event.target.value)}
                      disabled={optionsLoading}
                      className={fieldClass}
                    >
                      <option value="">ללא קמפיין</option>
                      {dovrutCampaigns.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </FieldBlock>
                  <FieldBlock icon={<FolderKanban size={14} className="text-accent-secondary" />} label="פרויקט">
                    <select
                      value={dovrutProjectId}
                      onChange={(event) => handleDovrutProjectChange(event.target.value)}
                      disabled={optionsLoading}
                      className={fieldClass}
                    >
                      <option value="">ללא פרויקט</option>
                      {filteredDovrutProjects.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </FieldBlock>
                  <FieldBlock icon={<FolderKanban size={14} className="text-violet-500" />} label="אייטם">
                    <select
                      value={dovrutConceptId}
                      onChange={(event) => handleDovrutConceptChange(event.target.value)}
                      disabled={optionsLoading}
                      className={fieldClass}
                    >
                      <option value="">ללא אייטם</option>
                      {filteredDovrutConcepts.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </FieldBlock>
                </div>
                {itemSubtopic ? (
                  <p className="text-sm text-text-secondary">
                    המשימה תיכנס ל{toHebrewSubtopicLabel(itemSubtopic.name)}
                  </p>
                ) : (
                  <FieldBlock icon={<FolderKanban size={14} className="text-accent-cyan" />} label="תתי-נושא">
                    <SubtopicMultiSelect
                      options={subtopics}
                      value={subtopicIds}
                      onChange={handleSubtopicIdsChange}
                      disabled={optionsLoading || subtopics.length === 0}
                    />
                  </FieldBlock>
                )}
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <FieldBlock icon={<FolderKanban size={14} className="text-accent-cyan" />} label="תתי-נושא">
                  <SubtopicMultiSelect
                    options={subtopics}
                    value={subtopicIds}
                    onChange={handleSubtopicIdsChange}
                    disabled={optionsLoading || subtopics.length === 0}
                  />
                </FieldBlock>
                <FieldBlock icon={<FolderKanban size={14} className="text-accent-secondary" />} label="פרויקט">
                  <select
                    value={projectId}
                    onChange={(event) => setProjectId(event.target.value)}
                    disabled={optionsLoading || subtopicIds.length === 0}
                    className={fieldClass}
                  >
                    <option value="">ללא פרויקט</option>
                    {filteredProjects.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </FieldBlock>
              </div>
            )}
          </div>

          <div className={`${cardClass} space-y-4`}>
            <FieldBlock icon={<Sparkles size={14} className="text-accent-secondary" />} label="תיאור">
              <textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="הקשר, קישורים, הערות קצרות…"
                rows={4}
                className={`${fieldClass} min-h-[100px] resize-y`}
              />
            </FieldBlock>
            <div>
              <p className={labelClass}>
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-amber-500" />
                עדיפות
              </p>
              <div className="grid grid-cols-3 gap-2 rounded-2xl border border-border-weak bg-surface-2/40 p-1.5">
                {PRIORITY_SEGMENTS.map((item) => {
                  const active = priority === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => setPriority(item.value)}
                      className={`rounded-xl py-2.5 text-xs font-bold transition ${
                        active
                          ? "bg-gradient-to-l from-accent-primary to-accent-cyan text-white shadow-md shadow-accent-primary/30"
                          : "text-text-secondary hover:bg-surface-1/80 hover:text-text-primary"
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
            {isDovrut ? null : (
            <div>
              <p className={labelClass}>
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500" />
                סטטוס
              </p>
              <div
                className={`grid gap-2 rounded-2xl border border-border-weak bg-surface-2/40 p-1.5 ${canClose ? "grid-cols-2" : "grid-cols-1"}`}
              >
                {STATUS_SEGMENTS.filter((item) => canClose || item.value !== "completed").map((item) => {
                  const active = status === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => setStatus(item.value)}
                      className={`rounded-xl py-2.5 text-xs font-bold transition ${
                        active
                          ? "border border-accent-primary/50 bg-surface-1 text-accent-primary shadow-[0_0_20px_rgba(91,140,255,0.15)]"
                          : "text-text-secondary hover:bg-surface-1/80 hover:text-text-primary"
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
            )}
          </div>

          <div className={cardClass}>
            <p className="mb-3 text-sm font-semibold text-text-secondary">אנשים וזמן</p>
            <div className="space-y-4">
              <FieldBlock icon={<UserRound size={14} className="text-accent-primary" />} label="שיוך למשתמשים">
                <AssigneeMultiSelect
                  value={assignedToIds}
                  onChange={setAssignedToIds}
                  users={users}
                  menuMinWidth={360}
                />
              </FieldBlock>
              <FieldBlock icon={<CalendarClock size={14} className="text-accent-cyan" />} label="תאריך יעד">
                <input
                  type="datetime-local"
                  value={dueDate}
                  onChange={(event) => setDueDate(event.target.value)}
                  className={`${fieldClass} max-w-md text-sm`}
                />
              </FieldBlock>
            </div>
          </div>

          {error ? (
            <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm font-medium text-rose-700 dark:text-rose-300">
              {error}
            </div>
          ) : null}

          <div className="sticky bottom-0 z-[1] -mx-6 mt-2 border-t border-border-weak/80 bg-gradient-to-t from-surface-1 via-surface-1/97 to-transparent px-6 pt-5 pb-2 backdrop-blur-md">
            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-2xl border border-border-weak bg-surface-2/60 px-5 py-3 text-sm font-semibold text-text-primary transition hover:border-border-strong hover:bg-surface-2"
              >
                ביטול
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleSubmit()}
                className="rounded-2xl bg-gradient-to-l from-accent-primary to-accent-cyan px-6 py-3 text-sm font-bold text-white shadow-[0_10px_32px_rgba(79,70,229,0.35)] transition hover:shadow-[0_12px_36px_rgba(79,70,229,0.45)] disabled:opacity-55"
              >
                {loading ? "יוצרים משימה…" : "יצירת משימה"}
              </button>
            </div>
          </div>
        </div>
      </Drawer>
    </>
  );
}
