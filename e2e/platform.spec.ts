/** Signed-in platform checks (docs/use-cases.md: PL-5, PL-6, AG-37). Read-only. */
import { expect, expectScreen, getJson, test } from "./helpers";

test("PL-5 the test user is signed in and approved", async ({ request, access }) => {
  const profile = await getJson<{ id: string; email?: string }>(request, "/api/profile");
  expect(profile.id).toBe(access.userId);
});

test("PL-6 module roles load", async ({ access }) => {
  expect(typeof access.roles).toBe("object");
});

test("AG-37 staff opening the candidate sign-in page is not redirected in a loop", async ({ page, access }) => {
  test.skip(access.roles.agam === "candidate", "test user is a candidate");
  await expectScreen(page, "/agam/login", { finalPath: /^\/agam\/(login|me)$/ });
});
