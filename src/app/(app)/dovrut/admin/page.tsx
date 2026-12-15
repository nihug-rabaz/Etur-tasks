import { BellRing, UserCog } from "lucide-react";
import { HubGrid, HubPage, HubSection } from "@/components/shell/hub";
import { moduleUsersHref, requireModuleAdmin } from "@/components/shell/require-module-admin";

/** Spokesperson module settings (the "ניהול" tab). */
export default async function DovrutAdminPage() {
  const { isPlatformAdmin } = await requireModuleAdmin("dovrut", "/dovrut");
  const usersHref = moduleUsersHref("dovrut", isPlatformAdmin);
  return (
    <HubPage>
      <HubSection title="ניהול הדוברות">
        <HubGrid
          items={[
            {
              title: "מאשרים ותזכורות",
              description: "מי מאשר בכל שלב בציר, ותזכורות אישור",
              icon: BellRing,
              href: "/dovrut/admin/approvers",
            },
            {
              title: "חברי המודול והרשאות",
              description: "מי רואה ומי עורך בדוברות",
              icon: UserCog,
              href: usersHref,
              disabled: !usersHref,
              note: usersHref ? undefined : "דרך מנהל הפלטפורמה",
            },
          ]}
        />
      </HubSection>
    </HubPage>
  );
}
