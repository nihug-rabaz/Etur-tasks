import { UserCog } from "lucide-react";
import { DomainTabsSettingsPanel } from "@/components/admin/domain-tabs-settings-panel";
import { HubGrid, HubPage, HubSection } from "@/components/shell/hub";
import { moduleUsersHref, requireModuleAdmin } from "@/components/shell/require-module-admin";

/** Tasks module settings (the "ניהול" tab). The tab icons used to sit in the platform's "הגדרות מערכת". */
export default async function TasksAdminPage() {
  const { isPlatformAdmin } = await requireModuleAdmin("tasks", "/dashboard");
  const usersHref = moduleUsersHref("tasks", isPlatformAdmin);
  return (
    <HubPage>
      <HubSection title="חברי המודול">
        <HubGrid
          items={[
            {
              title: "חברי המשימות והרשאות",
              description: "מי עובד במשימות, ובאילו תתי-נושאים",
              icon: UserCog,
              href: usersHref,
              disabled: !usersHref,
              note: usersHref ? undefined : "דרך מנהל הפלטפורמה",
            },
          ]}
        />
      </HubSection>
      <HubSection title="תצוגת הטאבים במסך הראשי" hint="אייקון ותמונה לכל טאב בלוח המשימות.">
        <DomainTabsSettingsPanel />
      </HubSection>
    </HubPage>
  );
}
