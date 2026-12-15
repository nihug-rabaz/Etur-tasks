import Link from "next/link";
import { getModuleById } from "@/shared/modules/registry";
import { AuthorizationService } from "@/services/authorization.service";
import { UserService } from "@/services/user.service";
import { NeonDatabase } from "@/lib/db/neon";
import { toHebrewSubtopicLabel } from "@/lib/ui/labels";
import { UsersManagementPanel } from "@/components/admin/users-management-panel";
import { ModuleRoleService } from "@/shared/services/module-role.service";
import { ModuleAccessRequestService } from "@/shared/services/module-access-request.service";
import type { ModuleRole } from "@/shared/modules/types";
import {
  approveModuleRequestAction,
  approveUserAction,
  deleteUserAction,
  rejectModuleRequestAction,
  rejectUserAction,
  setUserModuleRoleAction,
  setUserPendingAction,
  syncUserPermissionsAction,
  updateUserRoleAction,
} from "@/app/(app)/admin/users/actions";

const domainLabelMap: Record<string, string> = {
  Recruitment: "איתור",
  Positioning: "מיצוב",
  General: "כללי",
};

/** `moduleId`: show only that module's members and requests (the module's "ניהול" tab links here). */
export async function UsersAdminScreen({ moduleId }: { moduleId?: string } = {}) {
  const authorizationService = new AuthorizationService();
  const adminProfile = await authorizationService.ensureAdmin();
  const userService = new UserService();
  const users = await userService.getUsers();
  const sql = NeonDatabase.createClient();
  const subtopics = await sql<Array<{ id: string; name: string; domain_name: string; domain_slug: string }>>`
    select distinct on (d.slug, s.name)
      s.id,
      s.name,
      d.name as domain_name,
      d.slug as domain_slug
    from subtopics s
    join domains d on d.id = s.domain_id
    order by
      d.slug,
      s.name,
      s.id
  `;
  const permissionRows = await sql<Array<{ user_id: string; subtopic_id: string; subtopic_name: string }>>`
    select usp.user_id, usp.subtopic_id, s.name as subtopic_name
    from user_subtopic_permissions usp
    join subtopics s on s.id = usp.subtopic_id
    order by s.name
  `;
  const permissionsByUser = new Map<string, Array<{ subtopic_id: string; subtopic_name: string }>>();
  for (const row of permissionRows) {
    const current = permissionsByUser.get(row.user_id) ?? [];
    current.push({ subtopic_id: row.subtopic_id, subtopic_name: row.subtopic_name });
    permissionsByUser.set(row.user_id, current);
  }
  const subtopicsByDomain = new Map<string, Array<{ id: string; name: string; domain_name: string }>>();
  for (const subtopic of subtopics) {
    const current = subtopicsByDomain.get(subtopic.domain_slug) ?? [];
    current.push({ id: subtopic.id, name: subtopic.name, domain_name: subtopic.domain_name });
    subtopicsByDomain.set(subtopic.domain_slug, current);
  }

  const permissionGroups = Array.from(subtopicsByDomain.entries()).map(([domainSlug, items]) => ({
    domainSlug,
    domainLabel: domainLabelMap[items[0]?.domain_name ?? ""] ?? items[0]?.domain_name ?? domainSlug,
    items: items.map((subtopic) => ({
      id: subtopic.id,
      name: toHebrewSubtopicLabel(subtopic.name),
    })),
  }));

  const permissionsRecord: Record<string, string[]> = {};
  for (const user of users) {
    permissionsRecord[user.id] = (permissionsByUser.get(user.id) ?? []).map((p) => p.subtopic_id);
  }

  const moduleRoleService = new ModuleRoleService();
  const moduleRolesByUser = await moduleRoleService.getRolesByUserIds(users.map((user) => user.id));

  const moduleRequestsByUser: Record<string, Array<{ moduleId: string; role: string; status: "pending" | "rejected" }>> = {};
  for (const request of await new ModuleAccessRequestService().list()) {
    (moduleRequestsByUser[request.user_id] ??= []).push({
      moduleId: request.module_id,
      role: request.requested_role,
      status: request.status,
    });
  }

  const inModule = (userId: string) =>
    !moduleId ||
    Boolean((moduleRolesByUser as Record<string, Record<string, unknown>>)[userId]?.[moduleId]) ||
    (moduleRequestsByUser[userId] ?? []).some((request) => request.moduleId === moduleId);
  const usersPayload = users.filter((user) => inModule(user.id)).map((user) => ({
    id: user.id,
    name: user.name ?? "",
    email: user.email ?? null,
    role: user.role,
    telegram_id: user.telegram_id,
    avatar: user.avatar,
    is_approved: user.is_approved,
    access_status: user.access_status ?? (user.is_approved ? "approved" : "pending"),
    approved_at: user.approved_at != null ? String(user.approved_at) : null,
    approved_by: user.approved_by ?? null,
    created_at: String(user.created_at),
  }));

  return (
    <section className="pb-8">
      {moduleId ? (
        <div className="vs-card mb-4 flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
          <span className="flex-1 font-semibold text-text-secondary">
            מוצגים רק חברי המודול <b className="text-text-primary">{getModuleById(moduleId)?.label ?? moduleId}</b> ({usersPayload.length})
          </span>
          <Link href="/platform/users" className="font-bold text-accent-primary hover:underline">
            לכל המשתמשים
          </Link>
        </div>
      ) : null}
      <UsersManagementPanel
        users={usersPayload}
        currentAdminId={adminProfile.id}
        permissionGroups={permissionGroups}
        permissionsByUser={permissionsRecord}
        moduleRolesByUser={moduleRolesByUser as Record<string, Record<string, ModuleRole>>}
        moduleRequestsByUser={moduleRequestsByUser}
        approveModuleRequestAction={approveModuleRequestAction}
        rejectModuleRequestAction={rejectModuleRequestAction}
        updateRoleAction={updateUserRoleAction}
        syncPermissionsAction={syncUserPermissionsAction}
        setModuleRoleAction={setUserModuleRoleAction}
        approveUserAction={approveUserAction}
        setPendingAction={setUserPendingAction}
        rejectUserAction={rejectUserAction}
        deleteUserAction={deleteUserAction}
      />
    </section>
  );
}
