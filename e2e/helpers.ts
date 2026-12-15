import fs from "node:fs";
import { expect, test as base, type APIRequestContext, type Page } from "@playwright/test";
import { AUTH_INFO_FILE, loadE2EEnv } from "./env";

export const e2eEnv = loadE2EEnv();

/** Prefix for every record a write test creates, so leftovers are easy to find and sweep. */
export const E2E_PREFIX = "E2E ";

export function signedInUserId(): string | null {
  if (!fs.existsSync(AUTH_INFO_FILE)) return null;
  return (JSON.parse(fs.readFileSync(AUTH_INFO_FILE, "utf8")) as { userId?: string }).userId ?? null;
}

type ModuleId = "tasks" | "agam" | "malshabim" | "nagadim" | "dovrut";

export type Access = {
  userId: string;
  isPlatformAdmin: boolean;
  roles: Partial<Record<ModuleId, string>>;
  /** Platform admins see every module (same rule as the portal). */
  has: (moduleId: ModuleId, allowed?: string[]) => boolean;
};

/** Signed-in tests: skipped (not failed) when the sign-in settings are missing. */
export const test = base.extend<{ access: Access }>({
  access: async ({ request }, provide) => {
    const userId = signedInUserId();
    test.skip(!userId, "No E2E sign-in settings (E2E_NEXTAUTH_SECRET, E2E_USER_EMAIL) — see e2e/README.md");

    const profileRes = await request.get("/api/profile");
    expect(profileRes.status(), "the minted session is accepted and the test user is approved").toBe(200);
    const profile = (await profileRes.json()) as { role?: string };
    const rolesRes = await request.get("/api/modules/roles");
    expect(rolesRes.status()).toBe(200);
    const { roles } = (await rolesRes.json()) as { roles: Access["roles"] };

    const isPlatformAdmin = profile.role === "admin";
    await provide({
      userId: userId!,
      isPlatformAdmin,
      roles,
      has: (moduleId, allowed) => {
        const role = roles[moduleId];
        if (!role) return moduleId === "tasks" || isPlatformAdmin;
        return allowed ? allowed.includes(role) || isPlatformAdmin : role !== "candidate";
      },
    });
  },
});

export { expect };

const ERROR_TEXTS = [
  "Application error",
  "This page couldn’t load",
  "This page couldn't load",
  "Internal Server Error",
  "Something went wrong",
];

/**
 * Opens a signed-in screen and checks it really rendered: no HTTP error, not bounced to
 * sign-in / pending approval, no error page, no uncaught exception in the browser.
 */
export async function expectScreen(page: Page, path: string, opts: { finalPath?: RegExp } = {}) {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  const response = await page.goto(path, { waitUntil: "domcontentloaded" });
  expect(response, `no response for ${path}`).not.toBeNull();
  expect(response!.status(), `${path} HTTP status`).toBeLessThan(400);

  const url = new URL(page.url());
  expect(url.pathname, `${path} bounced to sign-in`).not.toMatch(/^\/(login|pending-approval)/);
  if (opts.finalPath) expect(url.pathname).toMatch(opts.finalPath);

  await page.waitForLoadState("load");
  const body = page.locator("body");
  await expect(body).not.toBeEmpty();
  for (const text of ERROR_TEXTS) {
    await expect(body, `${path} shows an error page`).not.toContainText(text);
  }
  expect(pageErrors, `${path} threw in the browser`).toEqual([]);
}

/** GET a JSON API as the signed-in user and expect 200. */
export async function getJson<T>(request: APIRequestContext, path: string): Promise<T> {
  const res = await request.get(path);
  expect(res.status(), `${path} status`).toBe(200);
  return (await res.json()) as T;
}
