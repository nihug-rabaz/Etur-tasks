import { UserCog } from "lucide-react";
import { HubGrid, HubPage, HubSection } from "@/components/shell/hub";
import { requireModuleAdmin } from "@/components/shell/require-module-admin";

/** Nagadim module settings (the "ניהול" tab). */
export default async function NagadimAdminPage() {
  await requireModuleAdmin("nagadim", "/nagadim");
  return (
    <HubPage>
      <HubSection title="ניהול הנגדים">
        <HubGrid
          items={[
            {
              title: "חברי המודול והרשאות",
              description: "מי עורך ומי צופה בנגדים",
              icon: UserCog,
              href: "/nagadim/admin/users",
            },
          ]}
        />
      </HubSection>
    </HubPage>
  );
}
