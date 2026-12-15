import { redirect } from "next/navigation";

/** Moved: platform settings live at /platform/settings; the tasks tab icons at /tasks/admin. */
export default function AdminSettingsPage() {
  redirect("/platform/settings");
}
