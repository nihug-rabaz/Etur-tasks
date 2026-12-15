import { ClipboardCheck, UserCog } from "lucide-react";
import { HubGrid, HubPage, HubSection } from "@/components/shell/hub";
import { requireModuleAdmin } from "@/components/shell/require-module-admin";

/** Malshabim module settings (the "ניהול" tab). */
export default async function MalshabimAdminPage() {
  await requireModuleAdmin("malshabim", "/malshabim");
  return (
    <HubPage>
      <HubSection title="ניהול המלש״בים">
        <HubGrid
          items={[
            {
              title: "ממתינים לאישור",
              description: "תיקים שמחכים לאישור מנהל",
              icon: ClipboardCheck,
              href: "/malshabim/admin/approvals",
            },
            {
              title: "חברי המודול והרשאות",
              description: "מי מראיין, מי עורך ומי צופה",
              icon: UserCog,
              href: "/malshabim/admin/users",
            },
          ]}
        />
      </HubSection>
    </HubPage>
  );
}
