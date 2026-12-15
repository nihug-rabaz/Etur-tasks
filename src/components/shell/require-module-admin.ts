import { redirect } from "next/navigation";
import { AuthorizationService } from "@/services/authorization.service";
import { ModuleRoleService } from "@/shared/services/module-role.service";

/** The module "ניהול" tab: module admins and platform admins only; everyone else goes back to the module. */
export async function requireModuleAdmin(moduleId: string, fallback: string): Promise<{ isPlatformAdmin: boolean }> {
  const profile = await new AuthorizationService().getCurrentProfile();
  if (!profile) redirect("/login?reason=stale");
  const isPlatformAdmin = profile.role === "admin";
  if (isPlatformAdmin) return { isPlatformAdmin };
  const roles = await new ModuleRoleService().getRolesForUser(profile.id);
  if (roles[moduleId] !== "admin") redirect(fallback);
  return { isPlatformAdmin };
}

/** Members of a module are managed on the one users screen, filtered to the module (platform admins). */
export function moduleUsersHref(moduleId: string, isPlatformAdmin: boolean, ownScreen?: string): string | undefined {
  if (ownScreen) return ownScreen;
  return isPlatformAdmin ? `/platform/users?module=${moduleId}` : undefined;
}
