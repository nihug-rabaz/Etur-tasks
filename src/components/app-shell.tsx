"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { signOut } from "next-auth/react";
import { ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ImpersonationBanner, type ImpersonationViewState } from "@/components/admin/impersonation-banner";
import { SideMenu, SideMenuTrigger, useSideMenu, type SideMenuItem } from "@/components/side-menu";
import { ThemeToggle } from "@/components/theme-toggle";
import { PushNotificationsPanel } from "@/components/notifications/push-notifications-panel";
import { AdminMessageComposer } from "@/components/notifications/admin-message-composer";
import { CloseRequestsProvider } from "@/components/tasks/close-requests-context";
import { AdminCloseRequestsInbox } from "@/components/tasks/admin-close-requests-inbox";
import {
  canAccessModule,
  getNavForPathname,
  listAccessibleModules,
  resolveActiveModuleId,
  type ModuleAccessContext,
  type ModuleRole,
} from "@/shared/modules/registry";
import { DevelopedByCredit } from "@/components/developed-by-credit";
import { useShellBootstrap } from "@/components/shell-bootstrap";
import { CreateTaskDrawer } from "@/components/create-task-drawer";
import { AssistantFloatingPanel } from "@/components/assistant/floating-panel";
import { DevFeedbackFab } from "@/components/dev-feedback/dev-feedback-fab";
import { DovrutCreateFabStack } from "@/modules/dovrut/components/dovrut-create-fab-stack";
import { isAgamCandidateSoldier, isAgamEvaluatorOnly } from "@/modules/agam/lib/candidate-access";
import { EvaluatorShell } from "@/modules/agam/components/evaluator-shell";
import { previewKeyForHref } from "@/modules/dovrut/lib/nav-preview";
import { TasksLiveSyncProvider } from "@/components/tasks/tasks-live-sync";
import { writeLastModuleId } from "@/shared/modules/last-module";

function getBreadcrumbHref(segments: string[], index: number): string | null {
  const href = `/${segments.slice(0, index + 1).join("/")}`;
  const exactRoutes = new Set([
    "/",
    "/dashboard",
    "/tasks/active",
    "/tasks/upcoming",
    "/tasks/archive",
    "/admin/users",
    "/admin/settings",
    "/settings/profile",
    "/dovrut",
    "/dovrut/projects",
    "/dovrut/concepts",
    "/dovrut/items",
    "/dovrut/inquiry-subjects",
    "/dovrut/campaigns",
    "/dovrut/audiences",
    "/dovrut/news",
    "/dovrut/approvals",
    "/dovrut/approval/branch-head",
    "/dovrut/approval/deputy-commander",
    "/dovrut/approval/chief-rabbi",
    "/dovrut/admin/users",
    "/dovrut/admin/approvers",
    "/dovrut/tasks",
    "/dovrut/projects/archive",
    "/dovrut/recycle-bin",
    "/agam",
    "/agam/cycles",
    "/agam/candidates",
    "/agam/candidates/archive",
    "/agam/evaluate",
    "/agam/me",
    "/agam/admin",
    "/agam/admin/users",
    "/malshabim",
    "/malshabim/interview",
    "/malshabim/waitlist",
    "/malshabim/drafts",
    "/malshabim/board",
    "/malshabim/statistics",
    "/malshabim/admin/users",
    "/malshabim/admin/approvals",
    "/nagadim",
    "/nagadim/active",
    "/nagadim/positions",
    "/nagadim/gaps",
    "/nagadim/admin/users",
  ]);
  if (exactRoutes.has(href)) return href;

  const [section] = segments;
  if (
    section === "dovrut" &&
    index === 1 &&
    (segments[1] === "projects" ||
      segments[1] === "concepts" ||
      segments[1] === "items" ||
      segments[1] === "inquiry-subjects" ||
      segments[1] === "campaigns")
  ) {
    return href;
  }
  if (section === "agam" && index === 1 && (segments[1] === "candidates" || segments[1] === "cycles")) {
    return href;
  }
  if (section === "malshabim" && index === 1 && segments[1] === "candidates") {
    return href;
  }
  if (
    section === "nagadim" &&
    index === 1 &&
    (segments[1] === "active" || segments[1] === "positions" || segments[1] === "gaps")
  ) {
    return href;
  }
  const isDynamicDetails =
    index === 1 && (section === "projects" || section === "domains" || section === "subtopics");
  return isDynamicDetails ? href : null;
}

/** Hide raw UUIDs / opaque ids from the top crumb trail. */
function breadcrumbLabelForSegment(
  segment: string,
  labels: Record<string, string>,
): string | null {
  if (labels[segment]) return labels[segment];
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(segment)) {
    return null;
  }
  if (/^[A-Za-z0-9_-]{16,}$/.test(segment)) return null;
  return segment;
}

function CandidateShell({
  children,
  userLabel,
  banner,
}: {
  children: ReactNode;
  userLabel: string | null;
  banner?: ReactNode;
}) {
  return (
    <div className="relative flex min-h-screen min-w-0 flex-col overflow-x-clip bg-[color-mix(in_srgb,var(--background)_92%,#e8ecf3)] text-text-primary dark:bg-background">
      <div className="sticky top-0 z-30">
      {banner}
      <header className="border-b border-border-weak/40 bg-surface-1/90 px-3 py-2.5 backdrop-blur-md sm:px-4">
        <div className="mx-auto flex w-full max-w-lg items-center gap-2.5">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[10px] font-bold uppercase tracking-[0.16em] text-text-muted">קצינים</p>
            <h1 className="truncate text-sm font-extrabold text-text-primary">
              תיק אישי{userLabel ? ` · ${userLabel}` : ""}
            </h1>
          </div>
          <ThemeToggle />
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: "/login" })}
            aria-label="התנתקות"
            title="התנתקות"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-2 text-text-muted transition hover:bg-danger/15 hover:text-danger"
          >
            <LogOut size={16} />
          </button>
        </div>
      </header>
      </div>
      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col px-3 pb-10 pt-3 sm:px-4">
        {children}
      </main>
      <footer className="shrink-0 px-4 py-3">
        <DevelopedByCredit compact />
      </footer>
    </div>
  );
}

export function AppShell({
  children,
  candidateShell = false,
  evaluatorShell = false,
}: {
  children: ReactNode;
  candidateShell?: boolean;
  evaluatorShell?: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const segments = pathname.split("/").filter(Boolean);
  // Shell data rendered by the server with the page (null → fetch it below, as before).
  const bootstrap = useShellBootstrap();
  const [session, setSession] = useState<SessionSnapshot | null>(bootstrap?.session ?? null);
  const [profile, setProfile] = useState<ProfileSnapshot | null>(bootstrap?.profile ?? null);
  const [moduleRoles, setModuleRoles] = useState<Record<string, ModuleRole>>(bootstrap?.moduleRoles ?? {});
  const [moduleRolesLoaded, setModuleRolesLoaded] = useState(Boolean(bootstrap));
  const [impersonation, setImpersonation] = useState<ImpersonationViewState>(
    bootstrap?.profile?.impersonation ?? { active: false, actor: null, target: null },
  );
  const [bootstrapSeen, setBootstrapSeen] = useState(bootstrap);
  if (bootstrap !== bootstrapSeen) {
    // The server re-rendered the layout (router.refresh, e.g. after impersonation) — take its data.
    setBootstrapSeen(bootstrap);
    if (bootstrap) {
      setSession(bootstrap.session);
      setModuleRoles(bootstrap.moduleRoles);
      setModuleRolesLoaded(true);
      if (bootstrap.profile) {
        setProfile(bootstrap.profile);
        setImpersonation(bootstrap.profile.impersonation);
      }
    }
  }
  const bootstrapAtMount = useRef(bootstrap);
  const sideMenu = useSideMenu();

  const loadProfile = useCallback(async () => {
    const response = await fetch("/api/profile");
    if (!response.ok) return;
    const data = (await response.json()) as ProfileSnapshot;
    setProfile(data);
    if (data.impersonation) {
      setImpersonation(data.impersonation);
    } else {
      setImpersonation({ active: false, actor: null, target: null });
    }
  }, []);

  const loadModuleRoles = useCallback(async () => {
    const response = await fetch("/api/modules/roles");
    if (!response.ok) {
      setModuleRolesLoaded(true);
      return;
    }
    const data = (await response.json()) as { roles?: Record<string, ModuleRole> };
    setModuleRoles(data.roles ?? {});
    setModuleRolesLoaded(true);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const loadSession = async () => {
      const response = await fetch("/api/auth/session");
      if (!response.ok) return;
      const data = (await response.json()) as SessionSnapshot | null;
      if (cancelled || !data?.user) return;
      setSession(data);
    };
    const known = bootstrapAtMount.current;
    if (!known) void loadSession();
    if (!known?.profile) void loadProfile();
    if (!known) void loadModuleRoles();
    return () => {
      cancelled = true;
    };
  }, [loadProfile, loadModuleRoles]);

  const isRealAdmin = session?.user?.role === "admin" || Boolean(session?.user?.isAdmin);
  const isImpersonating = impersonation.active;
  const access: ModuleAccessContext = useMemo(
    () => ({
      isPlatformAdmin: isRealAdmin,
      moduleRoles,
    }),
    [isRealAdmin, moduleRoles],
  );
  const candidateMode =
    candidateShell ||
    (moduleRolesLoaded &&
      isAgamCandidateSoldier({
        isPlatformAdmin: isRealAdmin,
        platformRole: session?.user?.role,
        moduleRoles,
      }));
  const evaluatorMode =
    !candidateMode &&
    (evaluatorShell ||
      (moduleRolesLoaded &&
        isAgamEvaluatorOnly({
          isPlatformAdmin: isRealAdmin,
          platformRole: session?.user?.role,
          moduleRoles,
        })));

  const { module: activeModule, items: moduleNavItems } = useMemo(
    () => getNavForPathname(pathname, access, { isImpersonating }),
    [pathname, access, isImpersonating],
  );

  const accessibleModules = useMemo(() => listAccessibleModules(access), [access]);
  const activeModuleId = resolveActiveModuleId(pathname);

  const menuItems: SideMenuItem[] = useMemo(
    () =>
      moduleNavItems.map((item) => ({
        label: item.label,
        href: item.href,
        description: item.description,
        previewKey: previewKeyForHref(item.href) ?? undefined,
      })),
    [moduleNavItems],
  );

  const routeLabel = useMemo(() => {
    const labels: Record<string, string> = {
      ...(activeModule?.breadcrumbLabels ?? {}),
    };
    return labels;
  }, [activeModule]);

  const userLabel = profile?.name || session?.user?.name || session?.user?.email || null;
  const userAvatarUrl = profile?.avatar ?? null;
  const isDashboard =
    pathname === "/dashboard" ||
    pathname === "/dovrut" ||
    pathname === "/agam" ||
    pathname === "/malshabim" ||
    pathname === "/nagadim";
  const isHome = pathname === "/";
  const isModuleFullBleed =
    isDashboard ||
    isHome ||
    pathname.startsWith("/dovrut") ||
    pathname.startsWith("/agam") ||
    pathname.startsWith("/malshabim") ||
    pathname.startsWith("/nagadim");
  const showTasksChrome = activeModuleId === "tasks";
  const closeRequestsEnabled =
    showTasksChrome || pathname === "/dashboard" || pathname.startsWith("/dovrut/tasks");
  const hideCreateFab =
    isHome ||
    pathname === "/admin/users" ||
    pathname === "/dovrut/admin/users" ||
    pathname === "/agam/admin/users" ||
    pathname === "/malshabim/admin/users" ||
    pathname === "/malshabim/admin/approvals" ||
    pathname === "/nagadim/admin/users";
  const canEditDovrut =
    access.isPlatformAdmin || moduleRoles.dovrut === "admin" || moduleRoles.dovrut === "user";
  const canCreateAgam = moduleRoles.agam === "admin" || moduleRoles.agam === "ramad";
  const canCreateTasksModule =
    canAccessModule("tasks", access) ||
    (Boolean(session?.user) && !moduleRolesLoaded);
  const showCreateFab =
    !hideCreateFab &&
    !isImpersonating &&
    ((activeModuleId === "tasks" && canCreateTasksModule) ||
      (activeModuleId === "dovrut" && canEditDovrut) ||
      (activeModuleId === "agam" && canCreateAgam));

  useEffect(() => {
    if (activeModuleId) writeLastModuleId(activeModuleId);
  }, [activeModuleId]);

  useEffect(() => {
    if (!candidateMode) return;
    const allowed =
      pathname.startsWith("/agam/me") ||
      pathname.startsWith("/settings/profile") ||
      pathname.startsWith("/login");
    if (!allowed) {
      router.replace("/agam/me");
    }
  }, [candidateMode, pathname, router]);

  useEffect(() => {
    if (!evaluatorMode) return;
    const allowed = pathname.startsWith("/agam/evaluate") || pathname.startsWith("/settings/profile");
    if (!allowed) {
      router.replace("/agam/evaluate");
    }
  }, [evaluatorMode, pathname, router]);

  useEffect(() => {
    if (!moduleRolesLoaded || !session?.user || isHome || candidateMode || evaluatorMode) return;
    // /settings/* is personal (profile, font size) — every signed-in user may open it, not only tasks users.
    if (pathname.startsWith("/settings")) return;
    if (activeModuleId === "tasks" && !canAccessModule("tasks", access)) {
      router.replace("/");
    }
  }, [moduleRolesLoaded, session?.user, isHome, activeModuleId, access, router, candidateMode, evaluatorMode, pathname]);

  if (candidateMode) {
    return (
      <CandidateShell
        userLabel={userLabel}
        banner={<ImpersonationBanner state={impersonation} onStopped={loadProfile} />}
      >
        {children}
      </CandidateShell>
    );
  }

  if (evaluatorMode) {
    return (
      <EvaluatorShell
        userLabel={userLabel}
        banner={<ImpersonationBanner state={impersonation} onStopped={loadProfile} />}
      >
        {children}
      </EvaluatorShell>
    );
  }

  return (
    <CloseRequestsProvider
      enabled={closeRequestsEnabled}
      fallbackCanClose={isRealAdmin && !isImpersonating}
      fallbackUserId={
        typeof session?.user?.id === "string" ? session.user.id : null
      }
    >
      <TasksLiveSyncProvider
        enabled={closeRequestsEnabled}
      >
      <div className="relative flex min-h-screen min-w-0 flex-col overflow-x-clip bg-background text-text-primary transition-colors">
        <ImpersonationBanner state={impersonation} onStopped={loadProfile} />
        <SideMenu items={menuItems} userLabel={userLabel} userAvatarUrl={userAvatarUrl} state={sideMenu} />
        <header className="topbar w-full px-3 py-3 sm:px-6 lg:px-8">
          <div className="mx-auto flex w-full max-w-screen-2xl items-center gap-2 sm:gap-3">
            <SideMenuTrigger state={sideMenu} className="shrink-0" />
            {accessibleModules.length > 1 ? (
              <div className="hidden items-center gap-1 rounded-full bg-surface-2 p-1 sm:flex">
                {accessibleModules.map((module) => {
                  const active = activeModuleId === module.id;
                  const href =
                    module.id === "dovrut" && moduleRoles.dovrut === "approver" && !isRealAdmin
                      ? "/dovrut/approvals"
                      : module.id === "agam" && moduleRoles.agam === "user" && !isRealAdmin
                        ? "/agam/evaluate"
                        : module.href;
                  return (
                    <Link
                      key={module.id}
                      href={href}
                      prefetch={false}
                      onClick={() => writeLastModuleId(module.id)}
                      className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                        active
                          ? "bg-accent-primary text-white"
                          : "text-text-secondary hover:bg-accent-primary/12 hover:text-accent-primary"
                      }`}
                    >
                      {module.label}
                    </Link>
                  );
                })}
              </div>
            ) : null}
            <nav
              aria-label="פירורי לחם"
              className="min-w-0 flex-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              <ol className="flex w-max items-center gap-1.5 whitespace-nowrap text-xs sm:gap-2 sm:text-sm">
                <li>
                  <Link
                    href="/"
                    className="inline-flex items-center rounded-full bg-surface-2 px-3 py-1.5 font-semibold text-text-secondary transition hover:bg-accent-primary/12 hover:text-accent-primary"
                  >
                    פלטפורמה
                  </Link>
                </li>
                {segments.map((segment, index) => {
                  if (segment === "dashboard" && index === 0) return null;
                  const label = breadcrumbLabelForSegment(segment, routeLabel);
                  if (!label) return null;
                  const href = getBreadcrumbHref(segments, index);
                  return (
                    <li key={`${segment}-${index}`} className="inline-flex items-center gap-1.5 sm:gap-2">
                      <span className="text-text-muted/50">/</span>
                      {href ? (
                        <Link
                          href={href}
                          className="inline-flex items-center rounded-full bg-surface-2 px-3 py-1.5 font-semibold text-text-secondary transition hover:bg-accent-primary/12 hover:text-accent-primary"
                        >
                          {label}
                        </Link>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-surface-2/60 px-3 py-1.5 font-semibold text-text-muted">
                          {label}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ol>
            </nav>
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              {closeRequestsEnabled && isRealAdmin && !isImpersonating ? (
                <AdminCloseRequestsInbox />
              ) : null}
              <ThemeToggle />
              {showTasksChrome && isRealAdmin && !isImpersonating ? (
                <AdminMessageComposer iconOnly />
              ) : null}
              {showTasksChrome ? (
                <PushNotificationsPanel isAdmin={isRealAdmin && !isImpersonating} />
              ) : null}
              <DevFeedbackFab variant="header" />
            </div>
          </div>
        </header>
        <div
          className={`relative mx-auto flex w-full min-w-0 flex-1 flex-col ${
            isModuleFullBleed
              ? "max-w-none px-0 pb-0 pt-0"
              : "max-w-screen-2xl px-3 pb-6 pt-4 sm:px-6 sm:pt-5 lg:px-8"
          }`}
        >
          <main className="flex min-h-0 flex-1 flex-col">{children}</main>
        </div>
        {showCreateFab && activeModuleId === "dovrut" ? (
          <DovrutCreateFabStack showEntityCreates={!pathname.startsWith("/dovrut/tasks")} />
        ) : showCreateFab && activeModuleId === "agam" ? null : showCreateFab ? (
          <CreateTaskDrawer floating variant="tasks" triggerLabel="משימה חדשה" />
        ) : null}
        <AssistantFloatingPanel />
        <footer className="shrink-0 border-t border-border-weak/50 bg-surface-1/40 px-4 py-3 sm:px-6">
          <DevelopedByCredit compact />
        </footer>
      </div>
      </TasksLiveSyncProvider>
    </CloseRequestsProvider>
  );
}

type SessionSnapshot = {
  user?: {
    id?: string;
    name?: string | null;
    email?: string | null;
    isApproved?: boolean;
    isAdmin?: boolean;
    role?: string;
  };
};

type ProfileSnapshot = {
  name: string;
  avatar: string | null;
  impersonation?: ImpersonationViewState;
};
