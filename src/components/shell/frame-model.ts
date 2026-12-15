/**
 * The one frame every screen sits in (vision): which "area" a path belongs to, its tabs, its crumbs.
 *
 * Three areas, three levels of settings (docs/ux-logic-gaps.md §3):
 *   module   — /dashboard, /tasks, /dovrut, /agam, /malshabim, /nagadim (module settings = last tab "ניהול")
 *   platform — /platform (users, permissions, system settings), platform admins only
 *   personal — /settings (profile, font size, notifications), every signed-in user
 * Tabs come from the module definitions, so the tab bar and the side menu always show the same items (§1).
 */
import {
  getModuleById,
  getModuleNavItems,
  type AppModuleDefinition,
  type ModuleAccessContext,
  type ModuleNavItem,
} from "@/shared/modules/registry";
import { resolveShellArea } from "@/shared/modules/types";

export type FrameTab = { label: string; href: string; description?: string };

export type FrameArea = {
  key: string; // module id | "platform" | "personal"
  label: string;
  description: string;
  href: string;
  tabs: FrameTab[];
};

export const PLATFORM_AREA: FrameArea = {
  key: "platform",
  label: "ניהול פלטפורמה",
  description: "משתמשים, הרשאות והגדרות מערכת — לכל המודולים",
  href: "/platform",
  tabs: [
    { label: "סקירה", href: "/platform", description: "כל מה שמנהל פלטפורמה מנהל, במקום אחד" },
    { label: "משתמשים והרשאות", href: "/platform/users", description: "אישור משתמשים, תפקידים והרשאות לפי מודול" },
    { label: "הגדרות מערכת", href: "/platform/settings", description: "התראות, עוזר והגדרות כלליות" },
  ],
};

export const PERSONAL_AREA: FrameArea = {
  key: "personal",
  label: "הגדרות אישיות",
  description: "הפרופיל שלך, גודל הגופן וההתראות",
  href: "/settings/profile",
  tabs: [],
};

export function moduleEntryHref(moduleDef: AppModuleDefinition, access: ModuleAccessContext): string {
  if (access.isPlatformAdmin) return moduleDef.href;
  const role = access.moduleRoles[moduleDef.id];
  if (moduleDef.id === "dovrut" && role === "approver") return "/dovrut/approvals";
  if (moduleDef.id === "agam" && role === "user") return "/agam/evaluate";
  if (moduleDef.id === "agam" && role === "candidate") return "/agam/me";
  return moduleDef.href;
}

function toTabs(items: ModuleNavItem[]): FrameTab[] {
  return items.map((item) => ({ label: item.label, href: item.href, description: item.description }));
}

export function resolveFrameArea(
  pathname: string,
  access: ModuleAccessContext,
  options?: { isImpersonating?: boolean },
): FrameArea | null {
  const area = resolveShellArea(pathname);
  if (area.kind === "platform") return PLATFORM_AREA;
  if (area.kind === "personal") return PERSONAL_AREA;
  if (area.kind !== "module") return null;
  const moduleDef = getModuleById(area.id);
  if (!moduleDef) return null;
  return {
    key: moduleDef.id,
    label: moduleDef.label,
    description: moduleDef.description,
    href: moduleEntryHref(moduleDef, access),
    tabs: toTabs(getModuleNavItems(moduleDef, access, options)),
  };
}

/** The active tab is the longest tab href that prefixes the path; with no match, the area's first tab. */
export function activeTabHref(pathname: string, tabs: FrameTab[]): string | null {
  let best: FrameTab | null = null;
  for (const tab of tabs) {
    const hit = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
    if (hit && (!best || tab.href.length > best.href.length)) best = tab;
  }
  return best?.href ?? tabs[0]?.href ?? null;
}

export type Crumb = { label: string; href: string | null };

const ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const OPAQUE_RE = /^[A-Za-z0-9_-]{16,}$/;

/** What a record page is called, by the list it sits under (instead of hiding the id or printing it). */
const RECORD_LABEL: Record<string, string> = {
  candidates: "תיק מועמד",
  cycles: "מחזור",
  evaluate: "מועמד",
  projects: "פרויקט",
  campaigns: "קמפיין",
  items: "אייטם",
  concepts: "אייטם",
  "inquiry-subjects": "גורם תחקור",
  domains: "תחום",
  subtopics: "תת-נושא",
  positions: "תקן",
  active: "נגד",
};

const ROOT_SEGMENTS = new Set(["dashboard", "dovrut", "agam", "malshabim", "nagadim", "platform", "settings"]);

/**
 * Crumbs: ראשי › area › …segments. Every crumb that is a real screen is a link (bug 3 in the gaps list).
 * `extraLabels` names segments the module definition does not know.
 */
export function buildCrumbs(pathname: string, area: FrameArea | null, labels: Record<string, string> = {}): Crumb[] {
  const crumbs: Crumb[] = [{ label: "ראשי", href: "/" }];
  if (!area) return crumbs;
  crumbs.push({ label: area.label, href: area.href });

  const segments = pathname.split("/").filter(Boolean);
  const knownHrefs = new Set<string>([area.href, ...area.tabs.map((tab) => tab.href)]);
  let acc = "";
  segments.forEach((segment, index) => {
    acc += `/${segment}`;
    if (index === 0 && ROOT_SEGMENTS.has(segment)) return;
    if (index === 0 && area.key === "tasks" && segment === "tasks") return;
    const parent = segments[index - 1];
    let label = labels[segment] ?? null;
    if (!label && (ID_RE.test(segment) || OPAQUE_RE.test(segment))) {
      label = (parent && RECORD_LABEL[parent]) || "פרטים";
    }
    if (!label) label = decodeURIComponent(segment);
    if (label === area.label) return;
    const isLast = index === segments.length - 1;
    const tab = area.tabs.find((t) => t.href === acc);
    const href = isLast ? null : knownHrefs.has(acc) || tab ? acc : ID_RE.test(segment) ? acc : null;
    crumbs.push({ label: tab?.label ?? label, href });
  });
  // The area crumb is the current page on the area's home screen.
  if (crumbs.length === 2 && pathname === area.href) crumbs[1] = { label: area.label, href: null };
  return crumbs;
}

/** One way back: the nearest crumb above the current page that is a screen (null on tab roots). */
export function backHref(pathname: string, area: FrameArea | null, crumbs: Crumb[]): string | null {
  if (!area) return null;
  if (area.tabs.some((tab) => tab.href === pathname) || pathname === area.href) return null;
  for (let i = crumbs.length - 2; i >= 1; i -= 1) {
    if (crumbs[i].href) return crumbs[i].href;
  }
  return null;
}
