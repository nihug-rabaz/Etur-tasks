"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { DevelopedByCredit } from "@/components/developed-by-credit";
import { AreaTile } from "@/components/shell/area-identity";
import { DirectionSwitch } from "@/components/shell/direction";
import { Breadcrumbs, UserMenu } from "@/components/shell/frame";
import { backHref, buildCrumbs, type FrameArea } from "@/components/shell/frame-model";

/**
 * The same frame, narrowed for people who see one screen of one module (officers evaluators, candidates):
 * the same top bar, module identity, breadcrumbs and "חזרה" — without module switching or tabs.
 */
export function FocusedShell({
  area,
  moduleLabel,
  labels,
  userLabel,
  avatarUrl = null,
  signOutUrl,
  banner,
  width = "max-w-5xl",
  children,
}: {
  area: FrameArea;
  moduleLabel: string;
  labels?: Record<string, string>;
  userLabel: string | null;
  avatarUrl?: string | null;
  signOutUrl: string;
  banner?: ReactNode;
  width?: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const crumbs = [{ label: moduleLabel, href: null }, ...buildCrumbs(pathname, area, labels).slice(1)];
  const back = backHref(pathname, area, crumbs);
  return (
    <div className="vs-app agam-scope relative flex min-h-screen min-w-0 flex-col overflow-x-clip bg-background text-text-primary">
      {banner}
      <header className="vs-topbar">
        <div className={`mx-auto flex h-14 w-full ${width} items-center gap-3 px-3 sm:px-5`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-mador-omtz.png" alt="" className="h-9 w-9 shrink-0 object-contain" />
          <span className="vs-topbar-sep" aria-hidden />
          <AreaTile area="agam" size="sm" />
          <span className="min-w-0 flex-1 truncate text-sm font-extrabold text-text-primary">{area.label}</span>
          <DirectionSwitch />
          <UserMenu name={userLabel} email={null} avatarUrl={avatarUrl} isPlatformAdmin={false} signOutUrl={signOutUrl} />
        </div>
      </header>
      <div className={`mx-auto w-full ${width} px-3 pt-3 sm:px-5`}>
        <Breadcrumbs crumbs={crumbs} back={back} />
      </div>
      <main className={`relative mx-auto flex w-full ${width} flex-1 flex-col pb-10 pt-1`}>{children}</main>
      <footer className="shrink-0 px-4 py-3">
        <DevelopedByCredit compact />
      </footer>
    </div>
  );
}
