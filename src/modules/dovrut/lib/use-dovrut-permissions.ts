"use client";

import { useShellBootstrap } from "@/components/shell-bootstrap";

/** What the signed-in user may do in dovrut. The server checks again on every action. */
export function useDovrutPermissions(): { canEdit: boolean; canApprove: boolean } {
  const bootstrap = useShellBootstrap();
  // Not available: show the actions and let the server answer.
  if (!bootstrap) return { canEdit: true, canApprove: true };
  const { user } = bootstrap.session;
  const role =
    bootstrap.moduleRoles.dovrut ?? (user.role === "admin" || user.isAdmin ? "admin" : null);
  return {
    canEdit: role === "admin" || role === "user",
    canApprove: role === "admin" || role === "approver",
  };
}
