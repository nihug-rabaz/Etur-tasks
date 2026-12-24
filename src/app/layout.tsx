import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Fredoka, Geist_Mono, Heebo, Secular_One } from "next/font/google";
import { Toaster } from "sonner";
import { IntroSplash } from "@/components/intro-splash";
import { OneSignalBootstrap } from "@/components/onesignal/onesignal-bootstrap";
import { PwaInstallPrompt } from "@/components/pwa-install-prompt";
import { FontScaleRoot } from "@/components/ui/font-scale-root";
import { ShellBootstrapProvider } from "@/components/shell-bootstrap";
import { loadShellBootstrap } from "@/lib/shell/bootstrap";
import { isAgamCandidateSoldier } from "@/modules/agam/lib/candidate-access";
import { AuthorizationService } from "@/services/authorization.service";
import { ProfileService } from "@/services/profile.service";
import { ModuleRoleService } from "@/shared/services/module-role.service";
import { getFontScaleOption } from "@/lib/ui/font-scale";
import "./globals.css";

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const secularOne = Secular_One({
  variable: "--font-secular",
  subsets: ["hebrew", "latin"],
  weight: "400",
});

const heebo = Heebo({
  variable: "--font-heebo",
  subsets: ["hebrew", "latin"],
});

const fredoka = Fredoka({
  variable: "--font-plan-hand",
  subsets: ["hebrew", "latin"],
  weight: ["400", "500", "600", "700"],
});

// Link previews (WhatsApp, Telegram…) need absolute URLs; NEXTAUTH_URL is the site's own
// origin on production and on the dev preview.
const siteUrl = process.env.NEXTAUTH_URL || "https://etur.rabaz.co.il";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "מערכת ניהול משימות",
  description: "ניהול משימות ידידותי ליחידה ארגונית.",
  // Explicit absolute image URL (not the opengraph-image file convention): on Vercel previews
  // Next points file-based images at the protected deployment URL, which WhatsApp can't fetch.
  openGraph: {
    type: "website",
    locale: "he_IL",
    siteName: "מדור אומ״ץ",
    title: "מדור אומ״ץ",
    description: "מערכת העבודה של מדור אומ״ץ — הרבנות הצבאית",
    images: [
      {
        url: `${siteUrl}/og-image.jpg`,
        width: 1200,
        height: 630,
        type: "image/jpeg",
        alt: "מדור אומ״ץ — הרבנות הצבאית",
      },
    ],
  },
  applicationName: "משימות",
  appleWebApp: {
    capable: true,
    title: "משימות",
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      { url: "/favicon.ico?v=3", sizes: "any" },
      { url: "/favicon-16.png?v=3", sizes: "16x16", type: "image/png" },
      { url: "/favicon-32.png?v=3", sizes: "32x32", type: "image/png" },
      { url: "/favicon.png?v=3", sizes: "48x48", type: "image/png" },
      { url: "/icons/icon-192.png?v=3", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png?v=3", sizes: "180x180", type: "image/png" }],
    shortcut: "/favicon.ico?v=3",
  },
  other: {
    "apple-mobile-web-app-capable": "yes",
  },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const profile = await new AuthorizationService().getCurrentProfile();
  const [moduleRoles, fontScale] = profile
    ? await Promise.all([
        new ModuleRoleService().getRolesForUser(profile.id),
        new ProfileService().getFontScale(profile.id),
      ])
    : [{}, getFontScaleOption("default")];
  const shellBootstrap = await loadShellBootstrap(profile, moduleRoles);
  const candidateSoldier = isAgamCandidateSoldier({
    platformRole: profile?.role,
    moduleRoles,
  });
  const pathname = (await headers()).get("x-etur-pathname") ?? "";
  const isPublicDeepLink =
    pathname.startsWith("/agam/apply") ||
    pathname.startsWith("/agam/upload") ||
    pathname.startsWith("/dovrut-approve") ||
    pathname.startsWith("/dovrut-briefing/") ||
    pathname.startsWith("/dovrut-form/");
  const hidePlatformChrome = isPublicDeepLink || candidateSoldier;

  return (
    <html
      lang="he"
      dir="rtl"
      className={`${geistMono.variable} ${secularOne.variable} ${heebo.variable} ${fredoka.variable} h-full antialiased`}
      data-font-scale={fontScale.preset}
      suppressHydrationWarning
      style={{
        colorScheme: "light",
        fontSize: `${16 * fontScale.scale}px`,
        ["--app-font-scale" as string]: String(fontScale.scale),
      }}
    >
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
        <FontScaleRoot initialPreset={fontScale.preset} serverSynced={Boolean(profile)} />
        <OneSignalBootstrap externalId={profile?.id} />
        <ShellBootstrapProvider value={shellBootstrap}>
          {hidePlatformChrome ? null : <IntroSplash />}
          {children}
        </ShellBootstrapProvider>
        {hidePlatformChrome ? null : <PwaInstallPrompt />}
        <Toaster richColors theme="light" />
      </body>
    </html>
  );
}
