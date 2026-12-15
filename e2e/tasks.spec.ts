/** Tasks (משימות) — signed-in, read-only (docs/use-cases.md: TK-1..4, TK-9). */
import { expect, expectScreen, getJson, test } from "./helpers";

test.beforeEach(({ access }) => {
  test.skip(!access.has("tasks"), "test user has no tasks access");
});

test("TK-4 task changes API answers", async ({ request }) => {
  await getJson(request, "/api/tasks/changes");
});

test("TK-1 active tasks render", async ({ page }) => {
  await expectScreen(page, "/tasks/active", { finalPath: /^\/tasks\/active$/ });
});

test("TK-3 upcoming and archive render", async ({ page }) => {
  await expectScreen(page, "/tasks/upcoming");
  await expectScreen(page, "/tasks/archive");
});

test("TK-2 board renders, TK-9 and a project from it opens", async ({ page }) => {
  await expectScreen(page, "/dashboard");
  const project = page.locator('a[href^="/projects/"]').first();
  test.skip((await project.count()) === 0, "no project visible to the test user");
  const href = await project.getAttribute("href");
  expect(href).toBeTruthy();
  await expectScreen(page, href!);
});
