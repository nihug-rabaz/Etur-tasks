"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Archive,
  ClipboardCheck,
  LayoutDashboard,
  Layers,
  Settings2,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { ModuleRole } from "@/shared/modules/types";

const ITEMS: Array<{
  href: string;
  label: string;
  roles: ModuleRole[];
  icon: LucideIcon;
}> = [
  { href: "/agam", label: "ראשי", roles: ["admin", "ramad", "viewer"], icon: LayoutDashboard },
  { href: "/agam/cycles", label: "שנתונים", roles: ["admin", "ramad", "viewer"], icon: Layers },
  { href: "/agam/candidates", label: "מועמדים", roles: ["admin", "ramad", "viewer"], icon: Users },
  { href: "/agam/evaluate", label: "מעריכים", roles: ["admin", "ramad"], icon: ClipboardCheck },
  { href: "/agam/candidates/archive", label: "ארכיון", roles: ["admin", "ramad"], icon: Archive },
  { href: "/agam/admin", label: "ניהול", roles: ["admin"], icon: Settings2 },
];

function isActive(pathname: string, href: string): boolean {
  if (href === "/agam") return pathname === "/agam";
  if (href === "/agam/candidates") {
    return (
      pathname === "/agam/candidates" ||
      (pathname.startsWith("/agam/candidates/") && !pathname.startsWith("/agam/candidates/archive"))
    );
  }
  if (href === "/agam/cycles") {
    return pathname === "/agam/cycles" || pathname.startsWith("/agam/cycles/");
  }
  if (pathname === href) return true;
  return pathname.startsWith(`${href}/`);
}

export function AgamSectionNav({ role }: { role: ModuleRole | null }) {
  const pathname = usePathname();
  const items = ITEMS.filter((item) => (role ? item.roles.includes(role) : false));

  return (
    <>
      {/* Desktop: floating rail at the start edge (right in RTL) */}
      <aside
        className="pointer-events-none fixed start-2 top-1/2 z-30 hidden -translate-y-1/2 md:block lg:start-3"
        aria-label="ניווט קצינים"
      >
        <nav className={`${PANEL} pointer-events-auto flex w-[4.75rem] flex-col gap-1 p-2`}>
          {items.map((item) => (
            <NavItem key={item.href} item={item} active={isActive(pathname, item.href)} />
          ))}
        </nav>
      </aside>

      {/* Mobile: bottom dock */}
      <nav
        className="pointer-events-auto fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 md:hidden"
        aria-label="ניווט קצינים"
      >
        <div className={`${PANEL} flex items-stretch justify-between gap-0.5 p-1.5`}>
          {items.map((item) => (
            <NavItem key={item.href} item={item} active={isActive(pathname, item.href)} mobile />
          ))}
        </div>
      </nav>
    </>
  );
}

const PANEL =
  "ds-nav rounded-panel bg-[color-mix(in_srgb,var(--surface-glass)_90%,transparent)] shadow-raised backdrop-blur-xl";

function NavItem({ item, active, mobile = false }: { item: (typeof ITEMS)[number]; active: boolean; mobile?: boolean }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      title={item.label}
      aria-current={active ? "page" : undefined}
      data-active={active || undefined}
      className={`ds-nav-item ds-focus flex flex-col items-center justify-center gap-1 rounded-card text-center text-2xs font-bold leading-tight transition ${
        mobile ? "min-w-0 flex-1 px-0.5 py-2" : "px-1 py-2.5"
      } ${
        active
          ? "bg-accent-primary text-white shadow-[0_8px_18px_-10px_color-mix(in_srgb,var(--accent-primary)_80%,transparent)]"
          : "text-text-secondary hover:bg-tone-accent-soft hover:text-text-primary"
      }`}
    >
      <Icon size={mobile ? 17 : 18} strokeWidth={2.1} />
      <span className="max-w-full truncate">{item.label}</span>
    </Link>
  );
}
