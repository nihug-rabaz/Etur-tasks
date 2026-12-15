import { NextResponse } from "next/server";
import { z } from "zod";
import { AgamAccessService } from "@/modules/agam/services/access.service";
import { AgamOrgSettingsService } from "@/modules/agam/services/org-settings.service";
import { AgamProcessTaskService } from "@/modules/agam/services/process-task.service";
import { ModuleRoleService } from "@/shared/services/module-role.service";

export async function GET() {
  const access = await new AgamAccessService().requireAgamAccess();
  if ("error" in access) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  const [settings, moduleUsers] = await Promise.all([
    new AgamOrgSettingsService().getSingleton(),
    new ModuleRoleService().listModuleUsers("agam"),
  ]);
  const staff = moduleUsers
    .filter((user) => user.role !== "candidate")
    .map((user) => ({ user_id: user.user_id, name: user.name, role: user.role }));
  return NextResponse.json({ settings, staff });
}

const bodySchema = z.object({
  unit_name: z.string().min(1),
  logo_url: z.string().nullable().optional(),
  process_manager_ids: z.array(z.string().uuid()).max(20).optional(),
});

export async function PUT(request: Request) {
  const access = await new AgamAccessService().requireAgamAccess("admin");
  if ("error" in access) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  }
  const service = new AgamOrgSettingsService();
  const previousManagers = await service.getProcessManagerIds();
  await service.upsert(parsed.data.unit_name, parsed.data.logo_url);
  let reassigned = 0;
  if (parsed.data.process_manager_ids) {
    const next = [...new Set(parsed.data.process_manager_ids)];
    await service.setProcessManagers(next);
    const changed = next.length !== previousManagers.length || next.some((id) => !previousManagers.includes(id));
    if (changed) reassigned = await new AgamProcessTaskService().reassignOpenTasks(next);
  }
  const settings = await service.getSingleton();
  return NextResponse.json({ settings, reassigned });
}
