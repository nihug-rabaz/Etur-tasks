"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { ImpersonationViewState } from "@/components/admin/impersonation-banner";
import type { ModuleRole } from "@/shared/modules/types";

/**
 * Data the platform chrome needs on every page, computed once on the server in the root
 * layout so the shell does not fire its own requests after load (session, profile, roles,
 * assistant / dev-feedback access). `null` means "not available" — every consumer then
 * falls back to fetching from its API exactly as before.
 */
export type ShellBootstrap = {
  session: {
    user: {
      id: string;
      name: string | null;
      email: string | null;
      isApproved: boolean;
      isAdmin?: boolean;
      role: string;
    };
  };
  profile: {
    name: string;
    avatar: string | null;
    impersonation: ImpersonationViewState;
  } | null;
  moduleRoles: Record<string, ModuleRole>;
  /** Same answer as GET /api/assistant/access → allowed. */
  assistantAllowed: boolean;
  /** Same answers as GET /api/dev-feedback/access (canSubmit is derived per page on the client). */
  devFeedback: { isKobi: boolean; isPlatformAdmin: boolean };
};

const ShellBootstrapContext = createContext<ShellBootstrap | null>(null);

export function ShellBootstrapProvider({
  value,
  children,
}: {
  value: ShellBootstrap | null;
  children: ReactNode;
}) {
  return <ShellBootstrapContext.Provider value={value}>{children}</ShellBootstrapContext.Provider>;
}

export function useShellBootstrap(): ShellBootstrap | null {
  return useContext(ShellBootstrapContext);
}
