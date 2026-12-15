export type ModuleRole =
  | "admin"
  | "user"
  | "approver"
  | "viewer"
  | "ramad"
  | "candidate";

export interface ModuleNavItem {
  label: string;
  href: string;
  description?: string;
  roles?: ModuleRole[];
  adminOnly?: boolean;
  /** Shown only to platform admins (e.g. the platform-wide users screen), not to module admins. */
  platformAdminOnly?: boolean;
}

export interface AppModuleDefinition {
  id: string;
  label: string;
  description: string;
  href: string;
  navItems: ModuleNavItem[];
  adminNavItems?: ModuleNavItem[];
  breadcrumbLabels?: Record<string, string>;
}

export interface ModuleAccessContext {
  isPlatformAdmin: boolean;
  moduleRoles: Record<string, ModuleRole | undefined>;
}

export function resolveActiveModuleId(pathname: string): string | null {
  if (pathname === "/" || pathname === "") return null;
  if (pathname.startsWith("/dovrut")) return "dovrut";
  if (pathname.startsWith("/agam")) return "agam";
  if (pathname.startsWith("/malshabim")) return "malshabim";
  if (pathname.startsWith("/nagadim")) return "nagadim";
  if (
    pathname.startsWith("/tasks") ||
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/projects") ||
    pathname.startsWith("/domains") ||
    pathname.startsWith("/subtopics")
  ) {
    return "tasks";
  }
  return null;
}

/**
 * Where a path lives in the three-level frame: a module, the platform admin area, or the user's own settings.
 * Platform admin (/platform, old /admin) and personal settings (/settings) are no longer filed under the tasks module.
 */
export type ShellArea =
  | { kind: "module"; id: string }
  | { kind: "platform" }
  | { kind: "personal" }
  | { kind: "home" };

export function resolveShellArea(pathname: string): ShellArea {
  if (pathname.startsWith("/platform") || pathname.startsWith("/admin")) return { kind: "platform" };
  if (pathname.startsWith("/settings")) return { kind: "personal" };
  const id = resolveActiveModuleId(pathname);
  return id ? { kind: "module", id } : { kind: "home" };
}

export function canAccessModule(
  moduleId: string,
  access: ModuleAccessContext,
): boolean {
  if (access.isPlatformAdmin) return true;
  return Boolean(access.moduleRoles[moduleId]);
}

export function getModuleNavItems(
  moduleDef: AppModuleDefinition,
  access: ModuleAccessContext,
  options?: { isImpersonating?: boolean },
): ModuleNavItem[] {
  // Platform admins always get module admin nav (even if they also have a lower module role row).
  const role = access.isPlatformAdmin
    ? "admin"
    : access.moduleRoles[moduleDef.id];
  if (!role) return [];

  const showAdmin = role === "admin" && !options?.isImpersonating;

  if (role === "approver") {
    return moduleDef.navItems.filter(
      (item) => !item.adminOnly && (item.roles?.includes("approver") ?? false),
    );
  }

  if (role === "candidate") {
    return moduleDef.navItems.filter(
      (item) => !item.adminOnly && (item.roles?.includes("candidate") ?? false),
    );
  }

  if (role === "ramad") {
    return moduleDef.navItems.filter((item) => {
      if (item.adminOnly) return false;
      if (!item.roles) return true;
      return item.roles.includes("ramad") || item.roles.includes("user");
    });
  }

  if (role === "viewer") {
    return moduleDef.navItems.filter((item) => {
      if (item.adminOnly) return false;
      if (!item.roles) return true;
      return item.roles.includes("viewer") || item.roles.includes("user");
    });
  }

  const base = moduleDef.navItems.filter((item) => {
    if (item.adminOnly && !showAdmin) return false;
    if (!item.roles) return true;
    return item.roles.includes(role);
  });

  const adminItems =
    showAdmin && moduleDef.adminNavItems
      ? moduleDef.adminNavItems.filter((item) => !item.platformAdminOnly || access.isPlatformAdmin)
      : [];

  return [...base, ...adminItems];
}
