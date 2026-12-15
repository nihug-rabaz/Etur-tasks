"use client";

import { PlatformPortal } from "@/components/platform-portal";
import type { ModuleRole } from "@/shared/modules/registry";

export function ModuleHomeClient({
  isPlatformAdmin,
  initialRoles = {},
}: {
  isPlatformAdmin: boolean;
  initialRoles?: Record<string, ModuleRole>;
}) {
  // The page already read these roles on the server for this request — no second fetch.
  const moduleRoles = initialRoles;

  return (
    <PlatformPortal isPlatformAdmin={isPlatformAdmin} moduleRoles={moduleRoles} variant="page" />
  );
}
