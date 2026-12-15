import { redirect } from "next/navigation";

/** Moved: the platform users screen lives once, at /platform/users. */
export default function AdminUsersPage() {
  redirect("/platform/users");
}
