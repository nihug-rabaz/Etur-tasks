/**
 * Officers write flow (docs/use-cases.md: AG-5). Runs only with E2E_ALLOW_WRITES=1.
 * Creates a candidate named "E2E …" with no cycle (so the shared demo cycle is untouched),
 * checks it is listed, then deletes it. Leftovers from a crashed run are swept first.
 */
import { E2E_PREFIX, e2eEnv, expect, expectScreen, getJson, test } from "./helpers";

type Candidate = { id: string; full_name: string };

test.describe.configure({ mode: "serial" });

test.beforeEach(({ access }) => {
  test.skip(!e2eEnv.allowWrites, "write tests are off (set E2E_ALLOW_WRITES=1)");
  // Deleting a candidate needs an officers manager role.
  test.skip(!access.has("agam", ["admin", "ramad"]), "test user is not an officers manager");
});

async function sweepLeftovers(request: import("@playwright/test").APIRequestContext) {
  const { candidates } = await getJson<{ candidates: Candidate[] }>(request, "/api/agam/candidates?unassigned=1");
  for (const c of candidates.filter((c) => c.full_name.startsWith(E2E_PREFIX))) {
    await request.delete(`/api/agam/candidates/${c.id}`);
  }
}

test("AG-5 add an unassigned candidate, see it, delete it", async ({ page, request }) => {
  await sweepLeftovers(request);

  const stamp = Date.now().toString().slice(-8);
  const fullName = `${E2E_PREFIX}מועמד בדיקה ${stamp}`;
  const created = await request.post("/api/agam/candidates", {
    data: { fullName, personalNumber: `E2E${stamp}`, command: "E2E" },
  });
  expect(created.status()).toBe(201);
  const { candidate } = (await created.json()) as { candidate: Candidate };

  try {
    const { candidates } = await getJson<{ candidates: Candidate[] }>(request, "/api/agam/candidates?unassigned=1");
    expect(candidates.map((c) => c.id)).toContain(candidate.id);

    await expectScreen(page, `/agam/candidates/${candidate.id}`);
    await expect(page.locator("body")).toContainText(fullName);
  } finally {
    const removed = await request.delete(`/api/agam/candidates/${candidate.id}`);
    expect(removed.status()).toBe(200);
  }

  const { candidates: after } = await getJson<{ candidates: Candidate[] }>(request, "/api/agam/candidates?unassigned=1");
  expect(after.map((c) => c.id)).not.toContain(candidate.id);
});
