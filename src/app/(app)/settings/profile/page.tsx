import { redirect } from "next/navigation";
import { PushNotificationsPanel } from "@/components/notifications/push-notifications-panel";
import { TelegramNotificationsPanel } from "@/components/notifications/telegram-notifications-panel";
import { ProfileFontScalePanel } from "@/components/profile/profile-font-scale-panel";
import { ProfileSettingsPanel } from "@/components/profile/profile-settings-panel";
import { AuthorizationService } from "@/services/authorization.service";
import { ProfileService } from "@/services/profile.service";

/**
 * Personal level of settings, always from the user menu: profile, font size, notifications.
 * Every signed-in user may open it (not only tasks users).
 */
export default async function ProfileSettingsPage() {
  const authorizationService = new AuthorizationService();
  const sessionProfile = await authorizationService.ensureApproved();
  const profileService = new ProfileService();
  const profile = await profileService.getById(sessionProfile.id);
  if (!profile) {
    redirect("/");
  }
  const isAdmin = profile.role === "admin";

  return (
    <section className="mx-auto flex w-full max-w-2xl flex-col gap-5 pb-8">
      <ProfileSettingsPanel
        initialProfile={{
          id: profile.id,
          name: profile.name,
          email: profile.email ?? null,
          avatar: profile.avatar,
          role: profile.role,
        }}
      />
      <ProfileFontScalePanel />
      <div className="vs-card flex flex-col gap-4 p-5 sm:p-6">
        <div>
          <h2 className="text-base font-extrabold text-text-primary">התראות</h2>
          <p className="mt-0.5 text-sm text-text-muted">איך תדע שמשהו מחכה לך: התראה בדפדפן או הודעה בטלגרם.</p>
        </div>
        <div className="flex flex-wrap items-center gap-6">
          <div className="flex items-center gap-2.5">
            <PushNotificationsPanel isAdmin={isAdmin} />
            <span className="text-sm font-semibold text-text-secondary">התראות דפדפן</span>
          </div>
          <div className="flex items-center gap-2.5">
            <TelegramNotificationsPanel isAdmin={isAdmin} />
            <span className="text-sm font-semibold text-text-secondary">טלגרם</span>
          </div>
        </div>
      </div>
    </section>
  );
}
