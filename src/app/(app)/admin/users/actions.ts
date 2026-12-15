"use server";

import { revalidatePath } from "next/cache";
import { AuthorizationService } from "@/services/authorization.service";
import { NeonDatabase } from "@/lib/db/neon";
import { ModuleRoleService } from "@/shared/services/module-role.service";
import { ModuleAccessRequestService } from "@/shared/services/module-access-request.service";
import { UserService } from "@/services/user.service";
import type { ModuleRole } from "@/shared/modules/types";

const MODULE_ROLES: ModuleRole[] = ["admin", "user", "viewer", "approver", "ramad", "candidate"];

function revalidateUsersPaths() {
  revalidatePath("/platform/users");
  revalidatePath("/admin/users");
  revalidatePath("/dovrut/admin/users");
  revalidatePath("/agam/admin/users");
  revalidatePath("/malshabim/admin/users");
  revalidatePath("/nagadim/admin/users");
}

export async function updateUserRoleAction(formData: FormData) {
  const authorizationService = new AuthorizationService();
  await authorizationService.ensureAdmin();
  const userId = String(formData.get("userId"));
  const role = String(formData.get("role"));
  const sql = NeonDatabase.createClient();
  await sql`update profiles set role = ${role} where id = ${userId}`;
  revalidateUsersPaths();
}

export async function syncUserPermissionsAction(formData: FormData) {
  const authorizationService = new AuthorizationService();
  await authorizationService.ensureAdmin();
  const userId = String(formData.get("userId"));
  const selectedSubtopicIds = formData
    .getAll("subtopicIds")
    .map((value) => String(value))
    .filter(Boolean);
  const sql = NeonDatabase.createClient();
  await sql`delete from user_subtopic_permissions where user_id = ${userId}`;
  if (selectedSubtopicIds.length > 0) {
    await sql`
      insert into user_subtopic_permissions (user_id, subtopic_id)
      select ${userId}, subtopics.id
      from subtopics
      where subtopics.id = any(${selectedSubtopicIds})
      on conflict (user_id, subtopic_id) do nothing
    `;
  }
  revalidateUsersPaths();
}

export async function setUserModuleRoleAction(formData: FormData) {
  const authorizationService = new AuthorizationService();
  await authorizationService.ensureAdmin();
  const userId = String(formData.get("userId"));
  const moduleId = String(formData.get("moduleId"));
  const enabled = String(formData.get("enabled")) === "1";
  const roleRaw = String(formData.get("role") || "user");
  const role = (MODULE_ROLES.includes(roleRaw as ModuleRole) ? roleRaw : "user") as ModuleRole;
  const moduleRoleService = new ModuleRoleService();
  if (!enabled) {
    await moduleRoleService.clearRole(userId, moduleId);
  } else {
    await moduleRoleService.setRole(userId, moduleId, role);
    await new ModuleAccessRequestService().clear(userId, moduleId);
  }
  revalidateUsersPaths();
}

export async function approveUserAction(formData: FormData) {
  const authorizationService = new AuthorizationService();
  const admin = await authorizationService.ensureAdmin();
  const userId = String(formData.get("userId"));
  const sql = NeonDatabase.createClient();
  const rows = await sql<Array<{ role: string }>>`
    update profiles
    set
      is_approved = true,
      access_status = 'approved',
      approved_at = now(),
      approved_by = ${admin.id}
    where id = ${userId}
    returning role
  `;
  const platformRole = rows[0]?.role ?? "user";
  const moduleRoleService = new ModuleRoleService();
  await moduleRoleService.ensureDefaultAccess(userId, platformRole);
  revalidateUsersPaths();
}

export async function setUserPendingAction(formData: FormData) {
  const authorizationService = new AuthorizationService();
  await authorizationService.ensureAdmin();
  const userId = String(formData.get("userId"));
  const sql = NeonDatabase.createClient();
  await sql`
    update profiles
    set
      is_approved = false,
      access_status = 'pending',
      approved_at = null,
      approved_by = null
    where id = ${userId}
  `;
  revalidateUsersPaths();
}

export async function deleteUserAction(userId: string): Promise<{ ok: true; candidateFiles: number } | { ok: false; error: string }> {
  const authorizationService = new AuthorizationService();
  const admin = await authorizationService.ensureAdmin();
  if (userId === admin.id) return { ok: false, error: "אי אפשר למחוק את המשתמש שלך" };
  const result = await new UserService().deleteUser(userId, admin.id);
  if (result.ok) revalidateUsersPaths();
  return result;
}

export async function rejectUserAction(formData: FormData) {
  const authorizationService = new AuthorizationService();
  const admin = await authorizationService.ensureAdmin();
  const userId = String(formData.get("userId"));
  if (userId === admin.id) return;
  const sql = NeonDatabase.createClient();
  await sql`
    update profiles
    set
      is_approved = false,
      access_status = 'rejected',
      approved_at = null,
      approved_by = ${admin.id}
    where id = ${userId}
      and role <> 'admin'
  `;
  revalidateUsersPaths();
}

const REQUESTABLE_MODULES = new Set(["agam"]);

/** Approves a pending module access request: approves the profile if needed and grants the requested role. */
export async function approveModuleRequestAction(formData: FormData) {
  const authorizationService = new AuthorizationService();
  const admin = await authorizationService.ensureAdmin();
  const userId = String(formData.get("userId"));
  const moduleId = String(formData.get("moduleId"));
  if (!REQUESTABLE_MODULES.has(moduleId)) return;
  const requests = new ModuleAccessRequestService();
  const request = await requests.get(userId, moduleId);
  const role = (MODULE_ROLES.includes(request?.requested_role as ModuleRole)
    ? request?.requested_role
    : "user") as ModuleRole;
  const sql = NeonDatabase.createClient();
  await sql`
    update profiles
    set
      is_approved = true,
      access_status = 'approved',
      approved_at = coalesce(approved_at, now()),
      approved_by = coalesce(approved_by, ${admin.id})
    where id = ${userId} and is_approved = false
  `;
  await new ModuleRoleService().setRole(userId, moduleId, role);
  await requests.clear(userId, moduleId);
  revalidateUsersPaths();
}

export async function rejectModuleRequestAction(formData: FormData) {
  const authorizationService = new AuthorizationService();
  await authorizationService.ensureAdmin();
  const userId = String(formData.get("userId"));
  const moduleId = String(formData.get("moduleId"));
  await new ModuleAccessRequestService().reject(userId, moduleId);
  revalidateUsersPaths();
}
