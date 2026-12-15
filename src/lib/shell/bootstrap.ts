import "server-only";
import type { Session } from "next-auth";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth-options";
import type { ShellBootstrap } from "@/components/shell-bootstrap";
import { isDevFeedbackKobiApprover } from "@/modules/dev-feedback/access";
import { AssistantAccessService } from "@/modules/assistant/services/access.service";
import { ImpersonationService } from "@/services/impersonation.service";
import { ProfileService } from "@/services/profile.service";
import type { ModuleRole } from "@/shared/modules/types";
import type { Profile } from "@/types/models";

/**
 * Builds the shell data the client used to fetch from five APIs after every page load.
 * Each piece mirrors the API it replaces; any failure returns null (or a null piece) so the
 * client falls back to fetching that API — behaviour never gets worse than before.
 */
export async function loadShellBootstrap(
  profile: Profile | null,
  moduleRoles: Record<string, ModuleRole>,
): Promise<ShellBootstrap | null> {
  if (!profile?.is_approved) return null;
  try {
    const [session, profilePiece, assistantAllowed] = await Promise.all([
      getServerSession(authOptions as never) as Promise<Session | null>,
      loadProfilePiece(profile.id),
      new AssistantAccessService()
        .requireAccess()
        .then((access) => access.ok)
        .catch(() => false),
    ]);
    const user = session?.user;
    if (!user?.id) return null;
    return {
      session: {
        user: {
          id: String(user.id),
          name: user.name ?? null,
          email: user.email ?? null,
          isApproved: Boolean(user.isApproved),
          ...("isAdmin" in user ? { isAdmin: Boolean((user as { isAdmin?: boolean }).isAdmin) } : {}),
          role: String(user.role ?? "user"),
        },
      },
      profile: profilePiece,
      moduleRoles,
      assistantAllowed,
      devFeedback: {
        isKobi: isDevFeedbackKobiApprover(profile.email),
        isPlatformAdmin: profile.role === "admin",
      },
    };
  } catch (error) {
    console.error("[shell-bootstrap] falling back to client fetches:", error);
    return null;
  }
}

/** Mirrors GET /api/profile (name, avatar, impersonation). */
async function loadProfilePiece(profileId: string): Promise<ShellBootstrap["profile"]> {
  try {
    const [fullProfile, impersonation] = await Promise.all([
      new ProfileService().getById(profileId),
      new ImpersonationService().getSnapshot(),
    ]);
    if (!fullProfile) return null;
    return { name: fullProfile.name, avatar: fullProfile.avatar ?? null, impersonation };
  } catch {
    // e.g. the snapshot wanted to clear a stale impersonation cookie, which a layout can't do.
    return null;
  }
}
