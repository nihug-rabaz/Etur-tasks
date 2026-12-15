"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { signOut } from "next-auth/react";
import {
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  LayoutGrid,
  LogOut,
  Menu,
  Moon,
  ShieldCheck,
  Sun,
  UserRound,
  X,
} from "lucide-react";
import { AreaTile } from "@/components/shell/area-identity";
import { activeTabHref, type Crumb, type FrameArea } from "@/components/shell/frame-model";
import { writeLastModuleId } from "@/shared/modules/last-module";

export type SwitcherEntry = { id: string; label: string; description: string; href: string };

/* ------------------------------------------------------------------ brand */

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="vs-brand ds-focus flex min-w-0 items-center gap-2.5 rounded-control" aria-label="מדור אומ״ץ — ראשי">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo-mador-omtz.png" alt="" className="h-9 w-9 shrink-0 object-contain" />
      <span className={`min-w-0 leading-tight ${compact ? "hidden sm:block" : ""}`}>
        <span className="block truncate text-sm font-extrabold text-text-primary">מדור אומ״ץ</span>
        <span className="block truncate text-2xs font-semibold text-text-muted">הרבנות הצבאית</span>
      </span>
    </Link>
  );
}

/* ------------------------------------------------------------------ theme (dark/light) */

function useDarkMode(): [boolean, () => void] {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
  }, []);
  const toggle = () => {
    const next = !document.documentElement.classList.contains("dark");
    window.localStorage.setItem("taskflow-theme", next ? "dark" : "light");
    document.documentElement.classList.toggle("dark", next);
    document.documentElement.style.colorScheme = next ? "dark" : "light";
    setDark(next);
  };
  return [dark, toggle];
}

/* ------------------------------------------------------------------ popover helper */

function usePopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return { open, setOpen, ref };
}

function initialsOf(label: string | null): string {
  if (!label) return "?";
  const parts = label.replace(/@.*/, "").trim().split(/\s+/).filter(Boolean);
  return (parts[0]?.[0] ?? "?") + (parts[1]?.[0] ?? "");
}

export function UserAvatar({ name, url, size = 34 }: { name: string | null; url: string | null; size?: number }) {
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt="" className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <span
      className="vs-avatar inline-flex shrink-0 items-center justify-center rounded-full text-xs font-extrabold"
      style={{ width: size, height: size }}
    >
      {initialsOf(name)}
    </span>
  );
}

/* ------------------------------------------------------------------ user menu = personal level */

export function UserMenu({
  name,
  email,
  avatarUrl,
  isPlatformAdmin,
  signOutUrl = "/login",
}: {
  name: string | null;
  email: string | null;
  avatarUrl: string | null;
  isPlatformAdmin: boolean;
  signOutUrl?: string;
}) {
  const { open, setOpen, ref } = usePopover();
  const [dark, toggleDark] = useDarkMode();
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="התפריט שלי"
        className="vs-user-button ds-focus inline-flex items-center gap-2 rounded-full p-0.5 sm:pe-2.5"
      >
        <UserAvatar name={name} url={avatarUrl} />
        <span className="hidden max-w-[9rem] truncate text-xs font-bold text-text-secondary lg:inline">{name}</span>
        <ChevronDown size={14} className="hidden text-text-muted sm:inline" aria-hidden />
      </button>
      {open ? (
        <div role="menu" className="vs-popover absolute end-0 top-[calc(100%+0.5rem)] z-50 w-72 p-1.5">
          <div className="flex items-center gap-3 px-3 pb-3 pt-2.5">
            <UserAvatar name={name} url={avatarUrl} size={40} />
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold text-text-primary">{name ?? "משתמש"}</p>
              {email ? <p className="truncate text-xs text-text-muted" dir="ltr">{email}</p> : null}
            </div>
          </div>
          <div className="vs-menu-sep" />
          <Link role="menuitem" href="/settings/profile" onClick={() => setOpen(false)} className="vs-menu-item ds-focus">
            <UserRound size={17} aria-hidden />
            <span className="flex-1">הגדרות אישיות</span>
            <span className="text-2xs text-text-muted">פרופיל · גופן · התראות</span>
          </Link>
          <button role="menuitem" type="button" onClick={toggleDark} className="vs-menu-item ds-focus">
            {dark ? <Sun size={17} aria-hidden /> : <Moon size={17} aria-hidden />}
            <span className="flex-1 text-start">{dark ? "מצב בהיר" : "מצב כהה"}</span>
          </button>
          {isPlatformAdmin ? (
            <>
              <div className="vs-menu-sep" />
              <Link role="menuitem" href="/platform" onClick={() => setOpen(false)} className="vs-menu-item ds-focus">
                <ShieldCheck size={17} aria-hidden />
                <span className="flex-1">ניהול פלטפורמה</span>
              </Link>
            </>
          ) : null}
          <div className="vs-menu-sep" />
          <button
            role="menuitem"
            type="button"
            onClick={() => signOut({ callbackUrl: signOutUrl })}
            className="vs-menu-item vs-menu-item-danger ds-focus"
          >
            <LogOut size={17} aria-hidden />
            <span className="flex-1 text-start">התנתקות</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ module switcher (desktop) */

export function ModuleSwitcher({
  entries,
  activeKey,
  isPlatformAdmin,
}: {
  entries: SwitcherEntry[];
  activeKey: string | null;
  isPlatformAdmin: boolean;
}) {
  const { open, setOpen, ref } = usePopover();
  if (entries.length === 0) return null;
  const active = entries.find((entry) => entry.id === activeKey);
  return (
    <div ref={ref} className="relative hidden md:block">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="vs-switcher ds-focus inline-flex items-center gap-2 rounded-control py-1.5 pe-2.5 ps-1.5 text-sm font-bold"
      >
        {active ? <AreaTile area={active.id} size="sm" /> : <LayoutGrid size={16} className="mx-1 text-text-muted" aria-hidden />}
        <span>{active ? active.label : "כל המערכות"}</span>
        <ChevronDown size={14} className="text-text-muted" aria-hidden />
      </button>
      {open ? (
        <div role="menu" className="vs-popover absolute start-0 top-[calc(100%+0.5rem)] z-50 w-[22rem] p-1.5">
          <p className="px-3 pb-1 pt-2 text-2xs font-bold text-text-muted">המערכות שלך</p>
          {entries.map((entry) => (
            <Link
              key={entry.id}
              role="menuitem"
              href={entry.href}
              prefetch={false}
              onClick={() => {
                writeLastModuleId(entry.id);
                setOpen(false);
              }}
              data-active={entry.id === activeKey || undefined}
              className="vs-switch-item ds-focus"
            >
              <AreaTile area={entry.id} />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold text-text-primary">{entry.label}</span>
                <span className="block truncate text-xs text-text-muted">{entry.description}</span>
              </span>
            </Link>
          ))}
          {isPlatformAdmin ? (
            <>
              <div className="vs-menu-sep" />
              <Link role="menuitem" href="/platform" onClick={() => setOpen(false)} className="vs-switch-item ds-focus" data-active={activeKey === "platform" || undefined}>
                <AreaTile area="platform" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-text-primary">ניהול פלטפורמה</span>
                  <span className="block truncate text-xs text-text-muted">משתמשים, הרשאות והגדרות מערכת</span>
                </span>
              </Link>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ breadcrumbs + back */

export function Breadcrumbs({ crumbs, back }: { crumbs: Crumb[]; back: string | null }) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      {back ? (
        <Link href={back} className="vs-back ds-focus" aria-label="חזרה">
          <ArrowRight size={15} strokeWidth={2.3} aria-hidden />
          <span>חזרה</span>
        </Link>
      ) : null}
      <nav aria-label="פירורי לחם" className="min-w-0 flex-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <ol className="flex w-max items-center gap-1 whitespace-nowrap text-xs">
          {crumbs.map((crumb, index) => {
            const last = index === crumbs.length - 1;
            return (
              <li key={`${crumb.label}-${index}`} className="inline-flex items-center gap-1">
                {index > 0 ? <ChevronLeft size={13} className="text-text-muted/60" aria-hidden /> : null}
                {crumb.href && !last ? (
                  <Link href={crumb.href} className="vs-crumb ds-focus">
                    {crumb.label}
                  </Link>
                ) : (
                  <span className="vs-crumb" data-current={last || undefined} aria-current={last ? "page" : undefined}>
                    {crumb.label}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
    </div>
  );
}

/* ------------------------------------------------------------------ area header: identity, create, tabs */

export function AreaHeader({
  area,
  pathname,
  crumbs,
  back,
  action,
}: {
  area: FrameArea;
  pathname: string;
  crumbs: Crumb[];
  back: string | null;
  action?: ReactNode;
}) {
  const current = activeTabHref(pathname, area.tabs);
  const currentTab = area.tabs.find((tab) => tab.href === current);
  const tabsRef = useRef<HTMLDivElement | null>(null);

  // Keep the active tab in view on phones (the bar scrolls sideways).
  useEffect(() => {
    const el = tabsRef.current?.querySelector<HTMLElement>("[data-active]");
    el?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [current]);

  return (
    <>
      <div className="vs-area" data-area={area.key}>
        <div className="vs-container pt-3 sm:pt-4">
          <Breadcrumbs crumbs={crumbs} back={back} />
          <div className="mt-3 flex items-center gap-3 pb-3 sm:mt-4 sm:pb-4">
            <AreaTile area={area.key} size="lg" />
            <div className="min-w-0 flex-1">
              <p className="vs-area-title truncate">{area.label}</p>
              <p className="truncate text-xs text-text-muted sm:text-sm">{currentTab?.description ?? area.description}</p>
            </div>
            {action}
          </div>
        </div>
      </div>
      {area.tabs.length > 1 ? (
        <div className="vs-tabs-wrap" data-area={area.key}>
          <div className="vs-container">
            <div ref={tabsRef} role="tablist" aria-label={`ניווט ב${area.label}`} className="vs-tabs">
              {area.tabs.map((tab) => {
                const active = tab.href === current;
                return (
                  <Link
                    key={tab.href}
                    href={tab.href}
                    role="tab"
                    aria-selected={active}
                    data-active={active || undefined}
                    data-admin={tab.label === "ניהול" || undefined}
                    className="vs-tab ds-focus"
                  >
                    {tab.label}
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

/* ------------------------------------------------------------------ phone menu (same items as the tabs) */

export function PhoneMenuButton({ onClick, open }: { onClick: () => void; open: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={open}
      aria-label={open ? "סגירת תפריט" : "תפריט"}
      className="vs-icon-button ds-focus md:hidden"
    >
      <Menu size={20} />
    </button>
  );
}

export function PhoneMenu({
  open,
  onClose,
  entries,
  area,
  pathname,
  isPlatformAdmin,
  name,
  avatarUrl,
}: {
  open: boolean;
  onClose: () => void;
  entries: SwitcherEntry[];
  area: FrameArea | null;
  pathname: string;
  isPlatformAdmin: boolean;
  name: string | null;
  avatarUrl: string | null;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [open, onClose]);
  if (!mounted || !open) return null;
  const current = area ? activeTabHref(pathname, area.tabs) : null;

  return createPortal(
    <div className="fixed inset-0 z-[80] md:hidden" dir="rtl">
      <div className="vs-scrim absolute inset-0" onClick={onClose} aria-hidden />
      <aside className="vs-drawer absolute inset-y-0 start-0 flex w-[86%] max-w-sm flex-col" aria-label="תפריט">
        <div className="flex items-center justify-between gap-2 px-4 pb-3 pt-[max(1rem,env(safe-area-inset-top))]">
          <Brand />
          <button type="button" onClick={onClose} aria-label="סגירת תפריט" className="vs-icon-button ds-focus">
            <X size={20} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-3 pb-4">
          {area && area.tabs.length > 0 ? (
            <section className="mb-4">
              <div className="flex items-center gap-2.5 px-2 pb-2">
                <AreaTile area={area.key} size="sm" />
                <p className="text-sm font-extrabold text-text-primary">{area.label}</p>
              </div>
              <nav className="flex flex-col gap-0.5">
                {area.tabs.map((tab) => (
                  <Link
                    key={tab.href}
                    href={tab.href}
                    onClick={onClose}
                    data-active={tab.href === current || undefined}
                    className="vs-drawer-link ds-focus"
                  >
                    <span className="flex-1">{tab.label}</span>
                    {tab.description ? <span className="max-w-[45%] truncate text-2xs text-text-muted">{tab.description}</span> : null}
                  </Link>
                ))}
              </nav>
            </section>
          ) : null}
          <p className="px-2 pb-1.5 text-2xs font-bold text-text-muted">המערכות שלך</p>
          <nav className="flex flex-col gap-0.5">
            {entries.map((entry) => (
              <Link
                key={entry.id}
                href={entry.href}
                prefetch={false}
                onClick={() => {
                  writeLastModuleId(entry.id);
                  onClose();
                }}
                data-active={entry.id === area?.key || undefined}
                className="vs-switch-item ds-focus"
              >
                <AreaTile area={entry.id} size="sm" />
                <span className="flex-1 text-sm font-bold text-text-primary">{entry.label}</span>
              </Link>
            ))}
            {isPlatformAdmin ? (
              <Link href="/platform" onClick={onClose} className="vs-switch-item ds-focus" data-active={area?.key === "platform" || undefined}>
                <AreaTile area="platform" size="sm" />
                <span className="flex-1 text-sm font-bold text-text-primary">ניהול פלטפורמה</span>
              </Link>
            ) : null}
          </nav>
        </div>
        <div className="vs-drawer-foot flex items-center gap-3 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <UserAvatar name={name} url={avatarUrl} />
          <Link href="/settings/profile" onClick={onClose} className="min-w-0 flex-1">
            <span className="block truncate text-sm font-bold text-text-primary">{name}</span>
            <span className="block text-2xs text-text-muted">הגדרות אישיות</span>
          </Link>
          <button type="button" onClick={() => signOut({ callbackUrl: "/login" })} aria-label="התנתקות" className="vs-icon-button ds-focus">
            <LogOut size={18} />
          </button>
        </div>
      </aside>
    </div>,
    document.body,
  );
}
