/**
 * Officers (קצינים) — signed-in, read-only (docs/use-cases.md: AG-1..4, AG-7, AG-8, AG-22).
 * Does not depend on exact counts: the dev data changes.
 */
import { expect, expectScreen, getJson, test } from "./helpers";

type Candidate = { id: string; full_name: string; cycle_id: string | null; archived?: boolean };
type Cycle = { id: string; name: string; archived?: boolean };

const RAMAD_ROLES = ["admin", "ramad", "viewer"];

test.describe("רמ״ד / admin", () => {
  test.beforeEach(({ access }) => {
    test.skip(!access.has("agam", RAMAD_ROLES), "test user has no officers manager role");
  });

  test("AG-4 officers APIs answer", async ({ request }) => {
    const { candidates } = await getJson<{ candidates: Candidate[] }>(request, "/api/agam/candidates");
    expect(Array.isArray(candidates)).toBe(true);
    const { cycles } = await getJson<{ cycles: Cycle[] }>(request, "/api/agam/cycles");
    expect(Array.isArray(cycles)).toBe(true);
    await getJson(request, "/api/agam/settings");
  });

  test("AG-1 the officers dashboard renders", async ({ page }) => {
    await expectScreen(page, "/agam", { finalPath: /^\/agam$/ });
  });

  test("AG-2 cycles list and a cycle page render", async ({ page, request }) => {
    await expectScreen(page, "/agam/cycles");
    const { cycles } = await getJson<{ cycles: Cycle[] }>(request, "/api/agam/cycles");
    test.skip(cycles.length === 0, "no cycles on dev");
    await expectScreen(page, `/agam/cycles/${cycles[0].id}`);
  });

  test("AG-7 ranking and בה״ד 1 pages render for a cycle", async ({ page, request }) => {
    const { cycles } = await getJson<{ cycles: Cycle[] }>(request, "/api/agam/cycles");
    test.skip(cycles.length === 0, "no cycles on dev");
    await expectScreen(page, `/agam/cycles/${cycles[0].id}/ranking`);
    await expectScreen(page, `/agam/cycles/${cycles[0].id}/bahad1`);
  });

  test("AG-3 a candidate file renders", async ({ page, request }) => {
    const { candidates } = await getJson<{ candidates: Candidate[] }>(request, "/api/agam/candidates");
    const candidate = candidates.find((c) => !c.archived);
    test.skip(!candidate, "no candidates on dev");
    await expectScreen(page, `/agam/candidates/${candidate!.id}`);
    await expect(page.locator("body")).toContainText(candidate!.full_name);
  });

  test("AG-8 candidate list and archive render", async ({ page }) => {
    await expectScreen(page, "/agam/candidates");
    await expectScreen(page, "/agam/candidates/archive");
  });
});

test.describe("מעריך portal", () => {
  test("AG-22 the evaluator portal renders for staff", async ({ page, access }) => {
    test.skip(!access.has("agam", ["admin", "ramad", "user", "viewer"]), "test user has no officers staff role");
    await expectScreen(page, "/agam/evaluate", { finalPath: /^\/agam\/evaluate$/ });
  });
});
