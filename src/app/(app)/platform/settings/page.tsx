import { AssistantReleasePanel } from "@/components/admin/assistant-release-panel";
import { OneSignalTestPanel } from "@/components/admin/onesignal-test-panel";
import { AuthorizationService } from "@/services/authorization.service";

/** Platform-wide system settings. The tasks tab icons moved to the tasks module's own "ניהול" tab. */
export default async function PlatformSettingsPage() {
  await new AuthorizationService().ensureAdmin();
  return (
    <section className="mx-auto flex w-full max-w-4xl flex-col gap-5 pb-8">
      <AssistantReleasePanel />
      <OneSignalTestPanel />
    </section>
  );
}
