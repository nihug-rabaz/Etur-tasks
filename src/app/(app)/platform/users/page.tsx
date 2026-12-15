import { UsersAdminScreen } from "@/components/admin/users-admin-screen";

type Search = Promise<Record<string, string | string[] | undefined>>;

/** The one users screen of the platform. `?module=agam` shows only that module's members (the module "ניהול" tab links here). */
export default async function PlatformUsersPage({ searchParams }: { searchParams?: Search }) {
  const q = searchParams ? await searchParams : {};
  const moduleId = typeof q.module === "string" ? q.module : undefined;
  return <UsersAdminScreen moduleId={moduleId} />;
}
