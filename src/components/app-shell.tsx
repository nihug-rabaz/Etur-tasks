"use client";

import { usePathname, useRouter } from "next/navigation";
import { ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ImpersonationBanner, type ImpersonationViewState } from "@/components/admin/impersonation-banner";
import { PushNotificationsPanel } from "@/components/notifications/push-notifications-panel";
import { CloseRequestsProvider } from "@/components/tasks/close-requests-context";
import { AdminCloseRequestsInbox } from "@/components/tasks/admin-close-requests-inbox";
import {
  canAccessModule,
  listAccessibleModules,
  resolveActiveModuleId,
  type ModuleAccessContext,
  type ModuleRole,
} from "@/shared/modules/registry";
import { DevelopedByCredit } from "@/components/developed-by-credit";
import { useShellBootstrap } from "@/components/shell-bootstrap";
import { AssistantFloatingPanel } from "@/components/assistant/floating-panel";
import { DevFeedbackFab } from "@/components/dev-feedback/dev-feedback-fab";
import { isAgamCandidateSoldier, isAgamEvaluatorOnly } from "@/modules/agam/lib/candidate-access";
import { EvaluatorShell } from "@/modules/agam/components/evaluator-shell";
import { TasksLiveSyncProvider } from "@/components/tasks/tasks-live-sync";
import { writeLastModuleId } from "@/shared/modules/last-module";
import { CreateMenu } from "@/components/shell/create-menu";
import { DirectionSwitch } from "@/components/shell/direction";
import { FocusedShell } from "@/components/shell/focused-shell";
import {
  AreaHeader,
  Brand,
  ModuleSwitcher,
  PhoneMenu,
  PhoneMenuButton,
  UserMenu,
  type SwitcherEntry,
} from "@/components/shell/frame";
import {
  backHref,
  buildCrumbs,
  moduleEntryHref,
  resolveFrameArea,
  type FrameArea,
} from "@/components/shell/frame-model";

const CANDIDATE_AREA: FrameArea = {
  key: "agam",
  label: "המצב שלי",
  description: "סטטוס ומסלול המיון שלך",
  href: "/agam/me",
  tabs: [{ label: "המצב שלי", href: "/agam/me" }],
};

/** Labels for platform and personal screens (module labels come from each module definition). */
const AREA_LABELS: Record<string, Record<string, string>> = {
  platform: { users: "משתמשים והרשאות", settings: "הגדרות מערכת", admin: "ניהול פלטפורמה" },
  personal: { profile: "הגדרות אישיות" },
};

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
  const [phoneMenuOpen, setPhoneMenuOpen] = useState(false);
  const closePhoneMenu = useCallback(() => setPhoneMenuOpen(false), []);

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

  // Close the phone menu on navigation.
  const [menuPath, setMenuPath] = useState(pathname);
  if (menuPath !== pathname) {
    setMenuPath(pathname);
    setPhoneMenuOpen(false);
  }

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

  const area = useMemo(
    () => resolveFrameArea(pathname, access, { isImpersonating }),
    [pathname, access, isImpersonating],
  );
  const activeModuleId = resolveActiveModuleId(pathname);
  const crumbLabels = useMemo(() => {
    if (!area) return {};
    if (AREA_LABELS[area.key]) return AREA_LABELS[area.key];
    return listAccessibleModules({ isPlatformAdmin: true, moduleRoles: {} }).find((m) => m.id === area.key)?.breadcrumbLabels ?? {};
  }, [area]);
  const crumbs = useMemo(() => buildCrumbs(pathname, area, crumbLabels), [pathname, area, crumbLabels]);
  const back = useMemo(() => backHref(pathname, area, crumbs), [pathname, area, crumbs]);

  const switcherEntries: SwitcherEntry[] = useMemo(
    () =>
      listAccessibleModules(access).map((moduleDef) => ({
        id: moduleDef.id,
        label: moduleDef.label,
        description: moduleDef.description,
        href: moduleEntryHref(moduleDef, access),
      })),
    [access],
  );

  const userLabel = profile?.name || session?.user?.name || session?.user?.email || null;
  const userEmail = session?.user?.email ?? null;
  const userAvatarUrl = profile?.avatar ?? null;
  const isHome = pathname === "/";
  const isModuleFullBleed =
    isHome ||
    pathname === "/dashboard" ||
    pathname.startsWith("/dovrut") ||
    pathname.startsWith("/agam") ||
    pathname.startsWith("/malshabim") ||
    pathname.startsWith("/nagadim");
  const showTasksChrome = activeModuleId === "tasks";
  const closeRequestsEnabled =
    showTasksChrome || pathname === "/dashboard" || pathname.startsWith("/dovrut/tasks");

  // One create button per module, for whoever may create there.
  const roleOf = (id: string) => moduleRoles[id];
  const canEdit = (id: string) => isRealAdmin || roleOf(id) === "admin" || roleOf(id) === "user";
  const canCreateHere =
    !isImpersonating &&
    area != null &&
    ((area.key === "tasks" && (canAccessModule("tasks", access) || (Boolean(session?.user) && !moduleRolesLoaded))) ||
      (area.key === "dovrut" && canEdit("dovrut")) ||
      (area.key === "agam" && (isRealAdmin || roleOf("agam") === "admin" || roleOf("agam") === "ramad")) ||
      (area.key === "malshabim" && canEdit("malshabim")) ||
      (area.key === "nagadim" && canEdit("nagadim")));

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
    if (activeModuleId === "tasks" && !canAccessModule("tasks", access)) {
      router.replace("/");
    }
  }, [moduleRolesLoaded, session?.user, isHome, activeModuleId, access, router, candidateMode, evaluatorMode]);

  if (candidateMode) {
    return (
      <FocusedShell
        area={CANDIDATE_AREA}
        moduleLabel="קצינים"
        labels={{ portal: "פורטל מועמד", bahad1: "הכנות לבה״ד 1" }}
        userLabel={userLabel}
        avatarUrl={userAvatarUrl}
        signOutUrl="/login"
        width="max-w-lg"
      >
        <div className="px-3 sm:px-4">{children}</div>
      </FocusedShell>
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
      <div className="vs-app relative flex min-h-screen min-w-0 flex-col overflow-x-clip bg-background text-text-primary transition-colors">
        <ImpersonationBanner state={impersonation} onStopped={loadProfile} />
        <header className="vs-topbar">
          <div className="vs-container flex h-14 items-center gap-1.5 sm:h-16 sm:gap-3">
            <PhoneMenuButton open={phoneMenuOpen} onClick={() => setPhoneMenuOpen((value) => !value)} />
            <Brand compact />
            <span className="vs-topbar-sep hidden md:block" aria-hidden />
            <ModuleSwitcher entries={switcherEntries} activeKey={area?.key ?? null} isPlatformAdmin={isRealAdmin} />
            <div className="flex-1" />
            <DirectionSwitch />
            {closeRequestsEnabled && isRealAdmin && !isImpersonating ? <AdminCloseRequestsInbox /> : null}
            <PushNotificationsPanel isAdmin={isRealAdmin && !isImpersonating} />
            <DevFeedbackFab variant="header" />
            <UserMenu
              name={userLabel}
              email={userEmail}
              avatarUrl={userAvatarUrl}
              isPlatformAdmin={isRealAdmin && !isImpersonating}
            />
          </div>
        </header>
        {area ? (
          <AreaHeader
            area={area}
            pathname={pathname}
            crumbs={crumbs}
            back={back}
            action={canCreateHere ? <CreateMenu moduleId={area.key} /> : null}
          />
        ) : null}
        <div
          className={`relative mx-auto flex w-full min-w-0 flex-1 flex-col ${
            isModuleFullBleed
              ? "max-w-none px-0 pb-0 pt-0"
              : "max-w-screen-2xl px-3 pb-6 pt-4 sm:px-6 sm:pt-5 lg:px-8"
          }`}
        >
          <main className="flex min-h-0 flex-1 flex-col">{children}</main>
        </div>
        <AssistantFloatingPanel />
        <PhoneMenu
          open={phoneMenuOpen}
          onClose={closePhoneMenu}
          entries={switcherEntries}
          area={area}
          pathname={pathname}
          isPlatformAdmin={isRealAdmin && !isImpersonating}
          name={userLabel}
          avatarUrl={userAvatarUrl}
        />
        <footer className="vs-footer shrink-0 px-4 py-3 pb-24 sm:px-6 md:pb-3">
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
