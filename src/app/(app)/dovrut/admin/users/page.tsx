import { redirect } from "next/navigation";

/** One users screen for the platform, filtered to the module (was a second copy of the platform screen). */
export default function Page() {
  redirect("/platform/users?module=dovrut");
}
