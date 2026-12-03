"use client";

import { Fragment, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { BookOpen, ChevronDown, Clock3, Filter, RefreshCw, Search, Trash2, UsersRound } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import type { Profile, UserAccessStatus } from "@/types/models";
import type { ModuleRole } from "@/shared/modules/types";
import { ImpersonateUserButton } from "@/components/admin/impersonation-banner";
import { UserPermissionsEditor } from "@/components/admin/user-permissions-editor";
import { ProfileSettingsPanel } from "@/components/profile/profile-settings-panel";
import { isRenderableAvatarUrl } from "@/lib/images/avatar";
import { AVATAR_PALETTE, initialsFrom, pickAvatarBg } from "@/lib/ui/avatar";

type PermissionGroup = {
  domainSlug: string;
  domainLabel: string;
  items: Array<{ id: string; name: string }>;
};

type StatusFilter = "all" | UserAccessStatus;
type SystemFilter = "all" | "tasks" | "dovrut" | "agam" | "malshabim" | "nagadim";

const APP_DEFS: Array<{
  id: "tasks" | "dovrut" | "agam" | "malshabim" | "nagadim";
  label: string;
  roles: Array<{ value: ModuleRole; label: string; hint: string }>;
}> = [
  {
    id: "tasks",
    label: "ניהול משימות",
    roles: [
      { value: "user", label: "משתמש", hint: "יצירה ועדכון משימות לפי תחומי הגישה" },
      { value: "viewer", label: "צופה", hint: "צפייה בלבד — בלי יצירה או עדכון" },
      { value: "admin", label: "מנהל", hint: "ניהול מלא במודול כולל משתמשים והגדרות" },
    ],
  },
  {
    id: "dovrut",
    label: "דוברות",
    roles: [
      {
        value: "user",
        label: "חפ״ש",
        hint: "עורך תוכן: יצירה ועריכת קמפיינים, פרויקטים ואייטמים — בלי אישורי שרשרת ובלי ניהול משתמשים",
      },
      { value: "viewer", label: "צופה", hint: "צפייה בתוכן בלבד — בלי עריכה" },
      { value: "approver", label: "מאשר", hint: "גישה לתורי האישור בלבד (רמ״ח / רמ״ט / רבצ״ר)" },
      { value: "admin", label: "מנהל", hint: "ניהול מלא במודול כולל משתמשים ומאשרים" },
    ],
  },
  {
    id: "agam",
    label: "קצינים",
    roles: [
      { value: "user", label: "ממיין (מעריך)", hint: "פורטל מעריכים: מועמדי המחזור הפעיל בלבד — ראיון, יום מיונים, יום מכין וסמ״ח" },
      { value: "ramad", label: "רמ״ד", hint: "ארכיון, ייצוא PDF והחלטה סופית" },
      { value: "viewer", label: "צופה", hint: "צפייה בתיקים בלבד" },
      { value: "admin", label: "מנהל", hint: "ניהול מלא כולל שאלון, קריטריונים והגדרות" },
      { value: "candidate", label: "חייל מועמד", hint: "צפייה בתיק שלו בלבד — סטטוס ומיקום במסלול" },
    ],
  },
  {
    id: "malshabim",
    label: "מלש״בים",
    roles: [
      { value: "user", label: "משתמש", hint: "יצירה ועריכת מועמדים וראיונות" },
      { value: "viewer", label: "צופה", hint: "צפייה בלבד — בלי יצירה או עדכון" },
      { value: "admin", label: "מנהל", hint: "ניהול מלא במודול כולל משתמשים וייבוא" },
    ],
  },
  {
    id: "nagadim",
    label: "נגדים",
    roles: [
      { value: "user", label: "משתמש", hint: "יצירה ועריכת מועמדים, שלבים ותקנים" },
      { value: "viewer", label: "צופה", hint: "צפייה בלבד — בלי יצירה או עדכון" },
      { value: "admin", label: "מנהל", hint: "ניהול מלא במודול כולל משתמשים" },
    ],
  },
];

function resolveAccessStatus(user: Profile): UserAccessStatus {
  if (user.access_status === "pending" || user.access_status === "approved" || user.access_status === "rejected") {
    return user.access_status;
  }
  return user.is_approved ? "approved" : "pending";
}

function ModuleAccessRow({
  app,
  userId,
  initialRole,
  action,
}: {
  app: (typeof APP_DEFS)[number];
  userId: string;
  initialRole: ModuleRole | null;
  action: (formData: FormData) => Promise<void>;
}) {
  const router = useRouter();
  const [enabled, setEnabled] = useState(Boolean(initialRole));
  const [role, setRole] = useState<ModuleRole>(initialRole ?? app.roles[0].value);
  const [pending, startTransition] = useTransition();

  const save = (nextEnabled: boolean, nextRole: ModuleRole) => {
    const prev = { enabled, role };
    setEnabled(nextEnabled);
    setRole(nextRole);
    const formData = new FormData();
    formData.set("userId", userId);
    formData.set("moduleId", app.id);
    formData.set("enabled", nextEnabled ? "1" : "0");
    formData.set("role", nextRole);
    startTransition(async () => {
      try {
        await action(formData);
        toast.success(nextEnabled ? `ההרשאה ל${app.label} נשמרה` : `הגישה ל${app.label} הוסרה`);
        router.refresh();
      } catch {
        setEnabled(prev.enabled);
        setRole(prev.role);
        toast.error("שמירת ההרשאה נכשלה");
      }
    });
  };

  return (
    <div
      className={`rounded-xl border border-[#e6e9ef] bg-white p-3 transition dark:border-slate-700 dark:bg-slate-800/60 ${
        pending ? "opacity-70" : ""
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-[#323338] dark:text-slate-100">{app.label}</span>
        <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#676879]">
          <input
            type="checkbox"
            checked={enabled}
            disabled={pending}
            onChange={(e) => save(e.target.checked, role)}
            className="h-4 w-4 rounded border-[#c5c7d0]"
          />
          {pending ? "שומר…" : enabled ? "כן" : "לא"}
        </label>
      </div>
      <div className="relative mt-2">
        <select
          value={role}
          disabled={!enabled || pending}
          onChange={(e) => save(true, e.target.value as ModuleRole)}
          className="w-full cursor-pointer appearance-none rounded-md border border-[#c5c7d0] bg-white py-2 ps-3 pe-8 text-sm font-medium text-[#323338] outline-none disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
        >
          {app.roles.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown
          size={14}
          className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-[#676879]"
        />
      </div>
      {enabled ? (
        <p className="mt-2 text-[11px] leading-snug text-[#676879] dark:text-slate-400">
          {app.roles.find((option) => option.value === role)?.hint}
        </p>
      ) : null}
    </div>
  );
}

function RequestButtons({
  userId,
  moduleId,
  approve,
  reject,
}: {
  userId: string;
  moduleId: string;
  approve: (formData: FormData) => Promise<void>;
  reject: (formData: FormData) => Promise<void>;
}) {
  const hidden = (
    <>
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="moduleId" value={moduleId} />
    </>
  );
  return (
    <div className="flex items-center gap-2">
      <form action={approve}>
        {hidden}
        <button
          type="submit"
          className="rounded-md bg-[#0073ea] px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#0060c3]"
        >
          לאשר
        </button>
      </form>
      <form action={reject}>
        {hidden}
        <button
          type="submit"
          className="rounded-md border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-700 dark:bg-rose-950/40 dark:text-rose-200"
        >
          לדחות
        </button>
      </form>
    </div>
  );
}

function roleShortLabel(moduleId: string, role: ModuleRole): string {
  if (moduleId === "dovrut") {
    if (role === "admin") return "מנהל";
    if (role === "approver") return "מאשר";
    if (role === "viewer") return "צופה";
    return "חפ״ש";
  }
  if (moduleId === "agam") {
    if (role === "admin") return "מנהל";
    if (role === "ramad") return "רמ״ד";
    if (role === "viewer") return "צופה";
    if (role === "candidate") return "חייל מועמד";
    return "ממיין";
  }
  if (role === "admin") return "מנהל";
  if (role === "viewer") return "צופה";
  return "משתמש";
}

export type ModuleRequestInfo = { moduleId: string; role: string; status: "pending" | "rejected" };

function pendingRequestsOf(requests: ModuleRequestInfo[] | undefined) {
  return (requests ?? []).filter((request) => request.status === "pending");
}

function requestLabel(request: ModuleRequestInfo): string {
  const app = APP_DEFS.find((item) => item.id === request.moduleId);
  const role = roleShortLabel(request.moduleId, request.role as ModuleRole);
  return `${role} · ${app?.label ?? request.moduleId}`;
}

interface UsersManagementPanelProps {
  users: Profile[];
  currentAdminId: string;
  permissionGroups: PermissionGroup[];
  permissionsByUser: Record<string, string[]>;
  moduleRolesByUser: Record<string, Record<string, ModuleRole>>;
  moduleRequestsByUser: Record<string, ModuleRequestInfo[]>;
  approveModuleRequestAction: (formData: FormData) => Promise<void>;
  rejectModuleRequestAction: (formData: FormData) => Promise<void>;
  updateRoleAction: (formData: FormData) => Promise<void>;
  syncPermissionsAction: (formData: FormData) => Promise<void>;
  setModuleRoleAction: (formData: FormData) => Promise<void>;
  approveUserAction: (formData: FormData) => Promise<void>;
  setPendingAction: (formData: FormData) => Promise<void>;
  rejectUserAction: (formData: FormData) => Promise<void>;
  deleteUserAction: (userId: string) => Promise<{ ok: true; candidateFiles: number } | { ok: false; error: string }>;
}

type DeleteTarget = { id: string; name: string; email: string | null };

export function UsersManagementPanel({
  users,
  currentAdminId,
  permissionGroups,
  permissionsByUser,
  moduleRolesByUser,
  moduleRequestsByUser,
  approveModuleRequestAction,
  rejectModuleRequestAction,
  updateRoleAction,
  syncPermissionsAction,
  setModuleRoleAction,
  approveUserAction,
  setPendingAction,
  rejectUserAction,
  deleteUserAction,
}: UsersManagementPanelProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [systemFilter, setSystemFilter] = useState<SystemFilter>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [profileOverrides, setProfileOverrides] = useState<Record<string, { name: string; avatar: string | null }>>({});

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((user) => {
      const access = resolveAccessStatus(user);
      const awaitingRole = pendingRequestsOf(moduleRequestsByUser[user.id]).length > 0;
      if (statusFilter === "all" && access === "rejected" && !awaitingRole) return false;
      if (statusFilter === "pending") {
        if (access !== "pending" && !awaitingRole) return false;
      } else if (statusFilter !== "all" && access !== statusFilter) {
        return false;
      }
      const roles = moduleRolesByUser[user.id] ?? {};
      if (systemFilter !== "all" && !roles[systemFilter]) return false;
      if (!q) return true;
      const blob = `${user.name} ${user.email ?? ""}`.toLowerCase();
      return blob.includes(q);
    });
  }, [users, query, statusFilter, systemFilter, moduleRolesByUser, moduleRequestsByUser]);

  const awaitingList = useMemo(
    () =>
      users.flatMap((user) =>
        pendingRequestsOf(moduleRequestsByUser[user.id]).map((request) => ({ user, request })),
      ),
    [users, moduleRequestsByUser],
  );

  return (
    <div className="overflow-hidden rounded-xl border border-[#e6e9ef] bg-white shadow-[0_1px_3px_rgba(0,0,0,0.06)] dark:border-slate-700 dark:bg-[#1e1e1e]">
      <div className="border-b border-[#e6e9ef] px-6 py-5 dark:border-slate-700">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-[1.75rem] font-semibold leading-tight tracking-tight text-[#323338] dark:text-slate-100">
              ניהול משתמשים
            </h1>
            <p className="mt-1 text-sm text-[#676879] dark:text-slate-400">
              אישורים, אפליקציות והרשאות — במבט אחד.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              title="בקרוב"
              className="inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium text-[#323338] transition hover:bg-[#f6f7fb] dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <BookOpen size={16} className="text-[#676879]" />
              מסמכים
            </button>
            <button
              type="button"
              title="בקרוב"
              className="inline-flex items-center gap-1.5 rounded-md border border-[#c5c7d0] bg-white px-3 py-2 text-sm font-medium text-[#323338] shadow-sm transition hover:bg-[#f6f7fb] dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700/80"
            >
              <UsersRound size={16} className="text-[#676879]" />
              ניהול צוותים
            </button>
            <button
              type="button"
              onClick={() => router.refresh()}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#0073ea] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0060c3] active:scale-[0.99]"
            >
              <RefreshCw size={16} />
              רענון
            </button>
          </div>
        </div>
      </div>

      <div className="border-b border-[#e6e9ef] bg-[#fafbfc] px-6 py-4 dark:border-slate-700 dark:bg-slate-900/50">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative min-w-0 flex-1 lg:max-w-xl">
            <Search
              size={18}
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#676879]"
              aria-hidden
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="חיפוש לפי שם / אימייל…"
              className="w-full rounded-md border border-[#c5c7d0] bg-white py-2.5 pe-10 ps-3 text-sm text-[#323338] outline-none transition placeholder:text-[#676879] focus:border-[#0073ea] focus:ring-2 focus:ring-[#0073ea]/25 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-[#c5c7d0] bg-white px-3 py-2 text-sm font-medium text-[#323338] dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200">
              <Filter size={16} className="text-[#676879]" />
              סטטוס
            </span>
            {(
              [
                { key: "all" as const, label: "הכל" },
                { key: "approved" as const, label: "מאושרים" },
                { key: "pending" as const, label: "ממתינים" },
                { key: "rejected" as const, label: "בוטלו" },
              ] as const
            ).map(({ key, label }) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`rounded-md px-3 py-2 text-xs font-semibold transition ${
                  statusFilter === key
                    ? "bg-[#0073ea] text-white shadow-sm"
                    : "bg-white text-[#676879] ring-1 ring-[#e6e9ef] hover:bg-[#f6f7fb] dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-600"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-md border border-[#c5c7d0] bg-white px-3 py-2 text-sm font-medium text-[#323338] dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200">
            <Filter size={16} className="text-[#676879]" />
            מערכת
          </span>
          {(
            [
              { key: "all" as const, label: "הכל" },
              { key: "tasks" as const, label: "משימות" },
              { key: "dovrut" as const, label: "דוברות" },
              { key: "agam" as const, label: "קצינים" },
              { key: "malshabim" as const, label: "מלש״בים" },
              { key: "nagadim" as const, label: "נגדים" },
            ] as const
          ).map(({ key, label }) => (
            <button
              key={key}
              type="button"
              onClick={() => setSystemFilter(key)}
              className={`rounded-md px-3 py-2 text-xs font-semibold transition ${
                systemFilter === key
                  ? "bg-[#0073ea] text-white shadow-sm"
                  : "bg-white text-[#676879] ring-1 ring-[#e6e9ef] hover:bg-[#f6f7fb] dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-600"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="mt-3 text-xs font-medium text-[#676879] dark:text-slate-500">
          מציג: {filtered.length} {filtered.length === 1 ? "משתמש" : "משתמשים"}
          {query.trim() || statusFilter !== "all" || systemFilter !== "all" ? ` מתוך ${users.length}` : ""}
        </p>
      </div>

      {awaitingList.length > 0 ? (
        <div className="border-b border-amber-200 bg-amber-50/70 px-6 py-4 dark:border-amber-900/50 dark:bg-amber-950/20">
          <p className="flex items-center gap-2 text-sm font-semibold text-[#323338] dark:text-slate-100">
            <Clock3 size={16} className="text-amber-600" />
            ממתינים לאישור מנהל ({awaitingList.length})
          </p>
          <ul className="mt-3 space-y-2">
            {awaitingList.map(({ user, request }) => (
              <li
                key={`${user.id}:${request.moduleId}`}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-white px-4 py-2.5 dark:border-amber-900/50 dark:bg-slate-900"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#323338] dark:text-slate-100">{user.name}</p>
                  <p className="truncate text-xs text-[#676879] dark:text-slate-400" dir="ltr">
                    {user.email ?? "—"}
                  </p>
                </div>
                <span className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                  מבקש הרשאה: {requestLabel(request)}
                </span>
                <RequestButtons
                  userId={user.id}
                  moduleId={request.moduleId}
                  approve={approveModuleRequestAction}
                  reject={rejectModuleRequestAction}
                />
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[980px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-[#e6e9ef] bg-[#f6f7fb] text-start dark:border-slate-700 dark:bg-slate-800/90">
              <th className="w-10 px-3 py-3" />
              <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#676879] dark:text-slate-400">
                שם
              </th>
              <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#676879] dark:text-slate-400">
                אימייל
              </th>
              <th className="w-40 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#676879] dark:text-slate-400">
                תפקיד מערכת
              </th>
              <th className="w-36 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#676879] dark:text-slate-400">
                סטטוס
              </th>
              <th className="w-52 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#676879] dark:text-slate-400">
                אפליקציות
              </th>
              <th className="w-44 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#676879] dark:text-slate-400">
                תחומי גישה
              </th>
              <th className="w-52 px-3 py-3 text-xs font-semibold uppercase tracking-wide text-[#676879] dark:text-slate-400">
                פעולות
              </th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((user) => {
              const access = resolveAccessStatus(user);
              const permCount = permissionsByUser[user.id]?.length ?? 0;
              const expanded = expandedId === user.id;
              const profileOverride = profileOverrides[user.id];
              const displayName = profileOverride?.name ?? user.name;
              const displayAvatar = profileOverride?.avatar ?? user.avatar;
              const avatarUrl = isRenderableAvatarUrl(displayAvatar) ? displayAvatar : null;
              const moduleRoles = moduleRolesByUser[user.id] ?? {};
              const awaitingRequests = pendingRequestsOf(moduleRequestsByUser[user.id]);

              return (
                <Fragment key={user.id}>
                  <tr className="group border-b border-[#e6e9ef] transition hover:bg-[#fafbfc] dark:border-slate-700/80 dark:hover:bg-slate-800/40">
                    <td className="px-3 py-3 align-middle">
                      <button
                        type="button"
                        onClick={() => setExpandedId((id) => (id === user.id ? null : user.id))}
                        className="rounded p-1 text-[#676879] transition hover:bg-[#e6e9ef] hover:text-[#323338] dark:hover:bg-slate-700 dark:hover:text-slate-100"
                        aria-expanded={expanded}
                        title="הרשאות מפורטות"
                      >
                        <ChevronDown
                          size={18}
                          className={`transition-transform ${expanded ? "rotate-180" : ""}`}
                        />
                      </button>
                    </td>
                    <td className="px-4 py-3 align-middle">
                      <div className="flex items-center gap-3">
                        {avatarUrl ? (
                          <img
                            src={avatarUrl}
                            alt=""
                            className="h-9 w-9 rounded-full object-cover ring-2 ring-white dark:ring-slate-700"
                          />
                        ) : (
                          <span
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white shadow-sm"
                            style={{ backgroundColor: pickAvatarBg(displayName || "?") }}
                          >
                            {initialsFrom(displayName || "?")}
                          </span>
                        )}
                        <span className="font-semibold text-[#323338] dark:text-slate-100">{displayName}</span>
                      </div>
                    </td>
                    <td className="max-w-[220px] px-4 py-3 align-middle">
                      <span className="truncate text-[#323338] dark:text-slate-300" title={user.email ?? undefined}>
                        {user.email ?? "—"}
                      </span>
                    </td>
                    <td className="px-4 py-3 align-middle">
                      <form action={updateRoleAction} className="min-w-0">
                        <input type="hidden" name="userId" value={user.id} />
                        <div className="relative">
                          <select
                            name="role"
                            defaultValue={user.role}
                            onChange={(e) => e.currentTarget.form?.requestSubmit()}
                            className="w-full cursor-pointer appearance-none rounded-md border border-[#c5c7d0] bg-white py-2 ps-3 pe-8 text-sm font-medium text-[#323338] outline-none transition hover:border-[#0073ea]/50 focus:border-[#0073ea] focus:ring-2 focus:ring-[#0073ea]/20 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                          >
                            <option value="user">משתמש</option>
                            <option value="admin">מנהל</option>
                          </select>
                          <ChevronDown
                            size={14}
                            className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-[#676879]"
                          />
                        </div>
                      </form>
                    </td>
                    <td className="px-4 py-3 align-middle">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                          access === "approved"
                            ? "bg-[#e5f7ed] text-[#00c875] dark:bg-emerald-950/50 dark:text-emerald-300"
                            : access === "rejected"
                              ? "bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300"
                              : "bg-[#fff4e5] text-[#ff6900] dark:bg-amber-950/40 dark:text-amber-300"
                        }`}
                      >
                        {access === "approved" ? "מאושר" : access === "rejected" ? "בוטל" : "ממתין"}
                      </span>
                      {access === "approved" && awaitingRequests.length > 0 ? (
                        <span className="ms-1.5 inline-flex rounded-full bg-[#fff4e5] px-2.5 py-1 text-xs font-semibold text-[#ff6900] dark:bg-amber-950/40 dark:text-amber-300">
                          ממתין להרשאה
                        </span>
                      ) : null}
                      {awaitingRequests.map((request) => (
                        <p
                          key={request.moduleId}
                          className="mt-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300"
                        >
                          מבקש: {requestLabel(request)}
                        </p>
                      ))}
                    </td>
                    <td className="px-4 py-3 align-middle">
                      <div className="flex flex-wrap gap-1.5">
                        {APP_DEFS.map((app) => {
                          const role = moduleRoles[app.id];
                          return (
                            <span
                              key={app.id}
                              className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                role
                                  ? "bg-[#e7f1ff] text-[#0073ea] dark:bg-sky-950/40 dark:text-sky-300"
                                  : "bg-[#f0f1f5] text-[#676879] dark:bg-slate-800 dark:text-slate-400"
                              }`}
                            >
                              {app.label}
                              {role ? ` · ${roleShortLabel(app.id, role)}` : " · לא"}
                            </span>
                          );
                        })}
                      </div>
                    </td>
                    <td className="px-4 py-3 align-middle">
                      <button
                        type="button"
                        onClick={() => setExpandedId((id) => (id === user.id ? null : user.id))}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#e6e9ef] bg-white px-2.5 py-1 text-xs font-semibold text-[#323338] shadow-sm transition hover:border-[#0073ea]/40 hover:text-[#0073ea] dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
                      >
                        <span className="flex items-center gap-0.5">
                          {permissionGroups.slice(0, 3).map((g, i) => (
                            <span
                              key={g.domainSlug}
                              className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-white text-[0.625rem] font-bold text-white dark:border-slate-900"
                              style={{ backgroundColor: AVATAR_PALETTE[i % AVATAR_PALETTE.length] }}
                              title={g.domainLabel}
                            >
                              {g.domainLabel.slice(0, 1)}
                            </span>
                          ))}
                        </span>
                        {permCount > 0 ? (
                          <span className="text-[#676879]">+{permCount}</span>
                        ) : (
                          <span className="text-[#676879]">הגדרה</span>
                        )}
                      </button>
                    </td>
                    <td className="px-3 py-3 align-middle">
                      <div className="flex flex-wrap items-center gap-2">
                        <ImpersonateUserButton
                          userId={user.id}
                          userName={displayName}
                          disabled={
                            user.id === currentAdminId ||
                            user.role === "admin" ||
                            access !== "approved"
                          }
                        />
                        {awaitingRequests.map((request) => (
                          <RequestButtons
                            key={request.moduleId}
                            userId={user.id}
                            moduleId={request.moduleId}
                            approve={approveModuleRequestAction}
                            reject={rejectModuleRequestAction}
                          />
                        ))}
                        {access !== "approved" && awaitingRequests.length === 0 ? (
                          <form action={approveUserAction}>
                            <input type="hidden" name="userId" value={user.id} />
                            <button
                              type="submit"
                              className="rounded-md bg-[#0073ea] px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#0060c3]"
                            >
                              לאשר
                            </button>
                          </form>
                        ) : (
                          <form action={setPendingAction}>
                            <input type="hidden" name="userId" value={user.id} />
                            <button
                              type="submit"
                              className="rounded-md border border-[#c5c7d0] bg-white px-3 py-1.5 text-xs font-semibold text-[#323338] transition hover:bg-[#f6f7fb] dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
                            >
                              להמתין
                            </button>
                          </form>
                        )}
                        {access === "pending" && user.id !== currentAdminId && user.role !== "admin" ? (
                          <form action={rejectUserAction}>
                            <input type="hidden" name="userId" value={user.id} />
                            <button
                              type="submit"
                              className="rounded-md border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-700 dark:bg-rose-950/40 dark:text-rose-200"
                            >
                              לבטל
                            </button>
                          </form>
                        ) : null}
                        {access === "rejected" ? (
                          <form action={setPendingAction}>
                            <input type="hidden" name="userId" value={user.id} />
                            <button
                              type="submit"
                              className="rounded-md border border-[#c5c7d0] bg-white px-3 py-1.5 text-xs font-semibold text-[#323338] transition hover:bg-[#f6f7fb] dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
                            >
                              להמתין
                            </button>
                          </form>
                        ) : null}
                        {user.id !== currentAdminId && user.role !== "admin" ? (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget({ id: user.id, name: displayName, email: user.email ?? null })}
                            title="מחיקת משתמש"
                            className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-semibold text-[#676879] transition hover:bg-rose-50 hover:text-rose-700 dark:text-slate-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-200"
                          >
                            <Trash2 size={14} />
                            מחיקה
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                  {expanded ? (
                    <tr className="bg-[#fafbfc] dark:bg-slate-900/30">
                      <td colSpan={8} className="border-b border-[#e6e9ef] px-4 py-4 dark:border-slate-700">
                        <div className="grid gap-4 xl:grid-cols-3">
                          <div>
                            <p className="mb-3 text-sm font-semibold text-[#323338] dark:text-slate-100">עריכת פרופיל</p>
                            <ProfileSettingsPanel
                              variant="compact"
                              initialProfile={{
                                id: user.id,
                                name: displayName,
                                email: user.email ?? null,
                                avatar: displayAvatar,
                                role: user.role,
                              }}
                              onUpdated={(profile) => {
                                setProfileOverrides((current) => ({
                                  ...current,
                                  [user.id]: { name: profile.name, avatar: profile.avatar },
                                }));
                              }}
                            />
                          </div>
                          <div>
                            <p className="mb-3 text-sm font-semibold text-[#323338] dark:text-slate-100">גישה לאפליקציות</p>
                            <div className="space-y-3">
                              {APP_DEFS.map((app) => (
                                <ModuleAccessRow
                                  key={`${app.id}:${moduleRoles[app.id] ?? "none"}`}
                                  app={app}
                                  userId={user.id}
                                  initialRole={moduleRoles[app.id] ?? null}
                                  action={setModuleRoleAction}
                                />
                              ))}
                            </div>
                          </div>
                          <div>
                            <p className="mb-3 text-sm font-semibold text-[#323338] dark:text-slate-100">הרשאות תתי-נושא</p>
                            <UserPermissionsEditor
                              userId={user.id}
                              isApproved={user.is_approved}
                              groups={permissionGroups}
                              selectedIds={permissionsByUser[user.id] ?? []}
                              syncAction={syncPermissionsAction}
                              variant="monday"
                            />
                          </div>
                        </div>
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {filtered.length === 0 ? (
        <div className="px-6 py-16 text-center text-sm font-medium text-[#676879] dark:text-slate-500">
          לא נמצאו משתמשים לפי הסינון.
        </div>
      ) : null}

      <DeleteUserModal target={deleteTarget} onClose={() => setDeleteTarget(null)} deleteAction={deleteUserAction} />
    </div>
  );
}

function DeleteUserModal({
  target,
  onClose,
  deleteAction,
}: {
  target: DeleteTarget | null;
  onClose: () => void;
  deleteAction: UsersManagementPanelProps["deleteUserAction"];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    if (isPending) return;
    setError(null);
    onClose();
  };

  const confirm = () => {
    if (!target) return;
    setError(null);
    startTransition(async () => {
      let result: Awaited<ReturnType<typeof deleteAction>>;
      try {
        result = await deleteAction(target.id);
      } catch (actionError) {
        console.error("[admin-delete-user]", actionError);
        setError("המחיקה נכשלה — רעננו את הדף ונסו שוב.");
        return;
      }
      if (!result.ok) {
        setError(result.error);
        return;
      }
      toast.success(
        result.candidateFiles > 0
          ? `${target.name || "המשתמש"} נמחק, יחד עם תיק המועמד שלו בקצינים`
          : `${target.name || "המשתמש"} נמחק`,
      );
      onClose();
      router.refresh();
    });
  };

  return (
    <Modal
      open={target !== null}
      onClose={close}
      size="md"
      title="מחיקת משתמש"
      icon={
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300">
          <Trash2 size={18} />
        </span>
      }
      footer={
        <>
          <button
            type="button"
            onClick={close}
            disabled={isPending}
            className="rounded-md border border-[#c5c7d0] bg-white px-4 py-2 text-sm font-semibold text-[#323338] transition hover:bg-[#f6f7fb] disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
          >
            ביטול
          </button>
          <button
            type="button"
            onClick={confirm}
            disabled={isPending}
            className="inline-flex items-center gap-1.5 rounded-md bg-rose-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-60"
          >
            <Trash2 size={15} />
            {isPending ? "מוחק…" : "מחיקה לצמיתות"}
          </button>
        </>
      }
    >
      {target ? (
        <div className="space-y-4 text-sm text-[#323338] dark:text-slate-200">
          <div className="flex items-center gap-3 rounded-xl border border-[#e6e9ef] bg-[#fafbfc] px-4 py-3 dark:border-slate-700 dark:bg-slate-800/60">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
              style={{ backgroundColor: pickAvatarBg(target.name || "?") }}
            >
              {initialsFrom(target.name || "?")}
            </span>
            <div className="min-w-0">
              <p className="truncate font-semibold">{target.name || "ללא שם"}</p>
              <p className="truncate text-xs text-[#676879] dark:text-slate-400">{target.email ?? "—"}</p>
            </div>
          </div>
          <ul className="list-disc space-y-1.5 ps-5 leading-relaxed">
            <li>המשתמש וההרשאות שלו לאפליקציות יוסרו מהמערכת.</li>
            <li>משימות, הודעות ואירועי יומן שיצר יועברו אליך — שום משימה לא תימחק.</li>
            <li>הערכות וראיונות שכתב בקצינים יישארו, עם השם שלו ככותב.</li>
            <li>אם הוא מועמד בקצינים — תיק המועמד שלו יימחק, כדי שיוכל להירשם מחדש.</li>
            <li>אם יתחבר שוב, ייפתח לו משתמש חדש שימתין לאישור.</li>
          </ul>
          <p className="font-semibold text-rose-700 dark:text-rose-300">אי אפשר לבטל את הפעולה.</p>
          {error ? (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-[0.8125rem] font-medium text-rose-800 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-200">
              {error}
            </p>
          ) : null}
        </div>
      ) : null}
    </Modal>
  );
}
