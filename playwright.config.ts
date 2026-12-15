import { defineConfig, devices } from "@playwright/test";
import { AUTH_STATE_FILE, loadE2EEnv } from "./e2e/env";

// Throws for anything that is not the dev preview (production and local servers are refused).
const env = loadE2EEnv();

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  workers: process.env.CI ? 4 : 2,
  retries: process.env.CI ? 1 : 0,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI
    ? [["list"], ["github"], ["html", { open: "never", outputFolder: "playwright-report" }]]
    : [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  outputDir: "test-results",
  use: {
    baseURL: env.baseURL,
    locale: "he-IL",
    timezoneId: "Asia/Jerusalem",
    // No traces in CI: a trace holds request headers (session cookie, bypass key) and CI uploads results.
    trace: process.env.CI ? "off" : "retain-on-failure",
    screenshot: "only-on-failure",
    extraHTTPHeaders: env.bypassSecret ? { "x-vercel-protection-bypass": env.bypassSecret } : {},
  },
  projects: [
    {
      name: "public",
      testMatch: /public\.spec\.ts$/,
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "signed-in",
      testIgnore: /public\.spec\.ts$/,
      use: {
        ...devices["Desktop Chrome"],
        // Written by global-setup (empty when the sign-in settings are missing; the tests then skip).
        storageState: AUTH_STATE_FILE,
      },
    },
  ],
});
