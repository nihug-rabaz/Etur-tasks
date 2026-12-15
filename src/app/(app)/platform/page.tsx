import { ClipboardList, ListChecks, Medal, Megaphone, Settings2, UserCog, UsersRound } from "lucide-react";
import { AdminMessageComposer } from "@/components/notifications/admin-message-composer";
import { HubGrid, HubPage, HubSection } from "@/components/shell/hub";
import { AuthorizationService } from "@/services/authorization.service";

/** Platform level of settings: one area outside the modules, platform admins only. */
export default async function PlatformHomePage() {
  await new AuthorizationService().ensureAdmin();
  return (
    <HubPage>
      <HubSection title="הפלטפורמה" hint="מה שחל על כל המודולים יחד. מנהלי מודול רואים רק את לשונית ״ניהול״ במודול שלהם.">
        <HubGrid
          items={[
            {
              title: "משתמשים והרשאות",
              description: "אישור משתמשים חדשים, תפקיד בכל מודול, בקשות גישה",
              icon: UserCog,
              href: "/platform/users",
            },
            {
              title: "הגדרות מערכת",
              description: "התראות דפדפן, שחרור העוזר והגדרות כלליות",
              icon: Settings2,
              href: "/platform/settings",
            },
          ]}
        />
        <div className="vs-card flex flex-wrap items-center gap-3 p-4 sm:p-5">
          <div className="min-w-0 flex-1">
            <p className="text-[0.95rem] font-extrabold text-text-primary">הודעה לכל המשתמשים</p>
            <p className="mt-0.5 text-sm text-text-muted">הודעת מנהל שתופיע לכל מי שמחובר, בכל מודול</p>
          </div>
          <AdminMessageComposer triggerLabel="הודעה חדשה" />
        </div>
      </HubSection>
      <HubSection title="ניהול בתוך כל מודול" hint="כל מודול מנהל את ההגדרות שלו בלשונית האחרונה, ״ניהול״, באותו מקום בכל מודול.">
        <HubGrid
          items={[
            { title: "משימות", description: "תצוגת הטאבים במסך הראשי וחברי המודול", icon: ListChecks, href: "/tasks/admin" },
            { title: "דוברות", description: "מאשרים, תזכורות אישור וחברי המודול", icon: Megaphone, href: "/dovrut/admin" },
            { title: "קצינים", description: "שאלון, קריטריונים, שלבים והגדרות המיון", icon: Medal, href: "/agam/admin" },
            { title: "מלש״בים", description: "תיקים לאישור מנהל וחברי המודול", icon: ClipboardList, href: "/malshabim/admin" },
            { title: "נגדים", description: "חברי המודול והרשאות", icon: UsersRound, href: "/nagadim/admin" },
          ]}
        />
      </HubSection>
    </HubPage>
  );
}
