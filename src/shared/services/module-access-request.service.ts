import { BaseService } from "@/services/base.service";

export type ModuleAccessRequestStatus = "pending" | "rejected";

export type ModuleAccessRequest = {
  user_id: string;
  module_id: string;
  requested_role: string;
  status: ModuleAccessRequestStatus;
  created_at: string;
};

/** Access requests from users who tried to enter a module without having a role in it. */
export class ModuleAccessRequestService extends BaseService {
  /** Records the request once; later calls keep the existing row (and its status). */
  public async request(
    userId: string,
    moduleId: string,
    role = "user",
  ): Promise<{ status: ModuleAccessRequestStatus; created: boolean }> {
    const db = this.getDb();
    const inserted = await db<{ status: ModuleAccessRequestStatus }[]>`
      insert into module_access_requests (user_id, module_id, requested_role)
      values (${userId}, ${moduleId}, ${role})
      on conflict (user_id, module_id) do nothing
      returning status
    `;
    if (inserted[0]) return { status: inserted[0].status, created: true };
    const rows = await db<{ status: ModuleAccessRequestStatus }[]>`
      select status from module_access_requests
      where user_id = ${userId} and module_id = ${moduleId}
    `;
    return { status: rows[0]?.status ?? "pending", created: false };
  }

  public async list(): Promise<ModuleAccessRequest[]> {
    const db = this.getDb();
    try {
      const rows = await db<(Omit<ModuleAccessRequest, "created_at"> & { created_at: Date | string })[]>`
        select user_id, module_id, requested_role, status, created_at
        from module_access_requests
        order by created_at asc
      `;
      return rows.map((row) => ({ ...row, created_at: new Date(row.created_at).toISOString() }));
    } catch {
      return [];
    }
  }

  public async get(userId: string, moduleId: string): Promise<ModuleAccessRequest | null> {
    const rows = await this.list();
    return rows.find((row) => row.user_id === userId && row.module_id === moduleId) ?? null;
  }

  public async reject(userId: string, moduleId: string): Promise<void> {
    const db = this.getDb();
    await db`
      update module_access_requests
      set status = 'rejected', updated_at = now()
      where user_id = ${userId} and module_id = ${moduleId}
    `;
  }

  public async clear(userId: string, moduleId: string): Promise<void> {
    const db = this.getDb();
    try {
      await db`
        delete from module_access_requests
        where user_id = ${userId} and module_id = ${moduleId}
      `;
    } catch {
      /* table may not exist yet */
    }
  }
}
