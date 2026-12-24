/**
 * Signed-out flows (docs/use-cases.md: PL-1..4, AG-20/21/30/31/32/36, DV-4).
 * No session, no writes.
 */
import { expect, test } from "@playwright/test";

test.describe("platform — signed out", () => {
  test("PL-1 home sends a signed-out visitor to sign-in", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/login(\?|$)/);
  });

  test("PL-2 a deep link keeps its destination through sign-in", async ({ page }) => {
    await page.goto("/agam/cycles");
    const url = new URL(page.url());
    expect(url.pathname).toBe("/login");
    expect(url.searchParams.get("callbackUrl")).toBe("/agam/cycles");
  });

  test("PL-3 sign-in page offers Google", async ({ page, request }) => {
    await page.goto("/login");
    await expect(page.getByRole("button", { name: /Google/ })).toBeVisible();

    const providers = await request.get("/api/auth/providers");
    expect(providers.status()).toBe(200);
    expect(Object.keys(await providers.json())).toContain("google");
  });

  for (const path of [
    "/api/profile",
    "/api/modules/roles",
    "/api/tasks/changes",
    "/api/agam/cycles",
    "/api/agam/candidates",
    "/api/agam/settings",
    "/api/malshabim/candidates",
    "/api/nagadim/candidates",
    "/api/dovrut/campaigns",
    "/api/dovrut/item-forms",
  ]) {
    test(`PL-4 ${path} refuses a signed-out caller`, async ({ request }) => {
      const res = await request.get(path, { maxRedirects: 0 });
      expect([401, 403]).toContain(res.status());
    });
  }
});

test.describe("officers — signed out", () => {
  test("AG-20 evaluator entry page renders", async ({ page }) => {
    const res = await page.goto("/agam/evaluator");
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1")).toBeVisible();
  });

  test("AG-21 evaluator portal sends a visitor to the evaluator entry", async ({ page }) => {
    await page.goto("/agam/evaluate");
    await expect(page).toHaveURL(/\/agam\/evaluator$/);
  });

  test("AG-30 candidate sign-in page renders", async ({ page }) => {
    const res = await page.goto("/agam/login");
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1")).toBeVisible();
  });

  test("AG-31 'my status' sends a visitor to candidate sign-in", async ({ page }) => {
    await page.goto("/agam/me");
    await expect(page).toHaveURL(/\/agam\/login$/);
  });

  test("AG-32 unknown registration link is refused cleanly", async ({ page, request }) => {
    const slug = `e2e-no-such-cycle-${Date.now()}`;
    const api = await request.get(`/api/agam/public/cycle/${slug}`);
    expect(api.status()).toBe(404);

    const res = await page.goto(`/agam/apply/${slug}`);
    expect(res?.status()).toBeLessThan(500);
    await expect(page.getByRole("heading", { name: "הקישור אינו פעיל" })).toBeVisible();
  });

  for (const path of ["/agam/portal", "/agam/upload"]) {
    test(`AG-36 ${path} without a token renders (no crash)`, async ({ page }) => {
      const res = await page.goto(path);
      expect(res?.status()).toBeLessThan(500);
      await expect(page).toHaveURL(new RegExp(`${path}$`));
    });
  }
});

test.describe("dovrut — signed out", () => {
  test("DV-4 a bad one-time approval link is refused cleanly", async ({ page }) => {
    const res = await page.goto("/dovrut-approve/e2e-invalid-token");
    expect(res?.status()).toBeLessThan(500);
    await expect(page).not.toHaveURL(/\/login/);
  });
});

test("PL-11 a notification skips the intro, also through the sign-in page", async ({ page }) => {
  const intro = page.getByText("לחצו להתחלה עם סאונד");
  const target = encodeURIComponent("/dovrut/items/1?push=1");
  await page.goto(`/login?callbackUrl=${target}`);
  await page.waitForFunction(() => sessionStorage.getItem("etur-intro-dismissed") === "1");
  await expect(intro).toBeHidden();

  await page.evaluate(() => sessionStorage.clear());
  await page.goto("/login?callbackUrl=%2Fdovrut");
  await expect(intro).toBeVisible();
});

test("DV-7 a briefing link opens without signing in, and an unknown one says so", async ({ page }) => {
  const res = await page.goto("/dovrut-briefing/00000000-0000-4000-8000-000000000000");
  expect(res?.status()).toBe(404);
  await expect(page).toHaveURL(/\/dovrut-briefing\//);
  await expect(page.getByText("הקישור לתדרוך כבר לא פעיל")).toBeVisible();
});

test("DV-8 an unknown item form link says so, and accepts nothing", async ({ page, request }) => {
  const res = await page.goto("/dovrut-form/e2e-invalid-token");
  expect(res?.status()).toBe(404);
  await expect(page).toHaveURL(/\/dovrut-form\//);
  await expect(page.getByText("הקישור לטופס כבר לא פעיל")).toBeVisible();
  const post = await request.post("/api/dovrut/public/item-form/e2e-invalid-token", { data: {} });
  expect(post.status()).toBe(404);
});
