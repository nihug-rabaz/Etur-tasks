/**
 * Officers write flows (docs/use-cases.md: AG-5, AG-13…AG-18). Run only with E2E_ALLOW_WRITES=1.
 * Every test creates its own candidate named "E2E …" with no cycle (so the shared demo cycle is
 * untouched and nobody is notified), saves, reads back what was stored, and deletes the candidate
 * (its evaluations go with it). Leftovers of crashed runs are swept once they are an hour old, so
 * two runs at the same time don't delete each other's candidates.
 */
import type { APIRequestContext } from "@playwright/test";
import { E2E_PREFIX, e2eEnv, expect, expectScreen, getJson, test as base } from "./helpers";

type Candidate = { id: string; full_name: string; created_at: string };

type CandidateFile = {
  candidate: Record<string, unknown> & { questionnaire_data: Record<string, unknown> | null };
  interviews: Array<{ evaluator_assessment: string | null; recommendation: string | null }>;
  evaluations: Array<{
    scores_data: Record<string, number>;
    final_score: number | null;
    final_feedback: string | null;
    weighted_score: number | null;
    passed: boolean | null;
  }>;
  prepDays: Array<{ mikra_score: number | null; general_impression: string | null; passed: boolean | null }>;
  smach: Array<{
    professional_scores: Record<string, number>;
    weighted_score: number | null;
    key_points: string | null;
    decision: string | null;
  }>;
  examResults: Array<{ test_key: string; score: number | null; run_time: string | null; count: number | null }>;
};

const SWEEP_AFTER_MS = 60 * 60 * 1000;

const listUnassigned = async (request: APIRequestContext) =>
  (await getJson<{ candidates: Candidate[] }>(request, "/api/agam/candidates?unassigned=1")).candidates;

const readFile = (request: APIRequestContext, id: string) =>
  getJson<CandidateFile>(request, `/api/agam/candidates/${id}`);

async function save(request: APIRequestContext, method: "post" | "put" | "patch", path: string, data: unknown) {
  const res = await request[method](path, { data });
  expect(res.status(), `${method.toUpperCase()} ${path}: ${res.ok() ? "" : await res.text()}`).toBe(200);
}

/** A fresh candidate per test, deleted afterwards even when the test fails. */
const test = base.extend<{ candidate: Candidate }>({
  // The opening intro covers the screen until it is dismissed, so mark it as already seen.
  page: async ({ page }, provide) => {
    await page.addInitScript(() => sessionStorage.setItem("etur-intro-dismissed", "1"));
    await provide(page);
  },
  candidate: async ({ access, request }, provide, testInfo) => {
    test.skip(!e2eEnv.allowWrites, "write tests are off (set E2E_ALLOW_WRITES=1)");
    // Deleting a candidate needs an officers manager role.
    test.skip(!access.has("agam", ["admin", "ramad"]), "test user is not an officers manager");

    for (const old of await listUnassigned(request)) {
      const age = Date.now() - new Date(old.created_at).getTime();
      if (old.full_name.startsWith(E2E_PREFIX) && age > SWEEP_AFTER_MS) {
        await request.delete(`/api/agam/candidates/${old.id}`);
      }
    }

    const stamp = `${Date.now().toString().slice(-8)}${testInfo.parallelIndex}`;
    const created = await request.post("/api/agam/candidates", {
      data: { fullName: `${E2E_PREFIX}מועמד בדיקה ${stamp}`, personalNumber: `E2E${stamp}`, command: "E2E" },
    });
    expect(created.status()).toBe(201);
    const { candidate } = (await created.json()) as { candidate: Candidate };

    await provide(candidate);

    // 404 is fine: the test itself may have deleted the candidate.
    const removed = await request.delete(`/api/agam/candidates/${candidate.id}`);
    expect([200, 404], "the test candidate is deleted").toContain(removed.status());
  },
});

test("AG-5 add an unassigned candidate, see it, delete it from its file", async ({ page, request, candidate }) => {
  expect((await listUnassigned(request)).map((c) => c.id)).toContain(candidate.id);

  await expectScreen(page, `/agam/candidates/${candidate.id}`);
  await expect(page.locator("body")).toContainText(candidate.full_name);

  await page.getByRole("button", { name: "מחיקת מועמד" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText(candidate.full_name);
  await dialog.getByRole("button", { name: "מחיקה לצמיתות" }).click();
  await page.waitForURL((url) => url.pathname === "/agam/candidates");

  expect((await listUnassigned(request)).map((c) => c.id)).not.toContain(candidate.id);
  expect((await request.get(`/api/agam/candidates/${candidate.id}`)).status()).toBe(404);
});

test("AG-13 the interview form saves, and saving again updates the same interview", async ({ page, request, candidate }) => {
  const fill = async (assessment: string, recommendation: string) => {
    await expectScreen(page, `/agam/candidates/${candidate.id}/interview`);
    await page.getByLabel("התרשמות והערכת הממיין").fill(assessment);
    await page.getByRole("button", { name: recommendation, exact: true }).click();
    await page.getByRole("button", { name: "שמירת ראיון" }).click();
    await page.waitForURL((url) => url.searchParams.get("stage") === "day_selection");
    const { interviews } = await readFile(request, candidate.id);
    expect(interviews).toHaveLength(1);
    expect(interviews[0]).toMatchObject({ evaluator_assessment: assessment, recommendation });
  };
  await fill("E2E התרשמות ראשונה", "ממליץ");
  await fill("E2E התרשמות מתוקנת", "ממליץ בהסתייגות");
});

test("AG-14 the selection-day evaluation form saves scores, feedback and decision", async ({ page, request, candidate }) => {
  await expectScreen(page, `/agam/candidates/${candidate.id}/evaluation`);
  const criteria = page.getByRole("radiogroup", { name: "ציון 1 עד 5" });
  await expect(criteria.first()).toBeVisible();
  const count = await criteria.count();
  for (let i = 0; i < count; i += 1) await criteria.nth(i).getByRole("radio").nth(3).click();
  await page.getByLabel("ציון סופי (1–100)").fill("83");
  await page.getByRole("button", { name: "לא עבר", exact: true }).click();
  await page.getByLabel("הערה מסכמת").fill("E2E הערה מסכמת");
  await page.getByRole("button", { name: "שמירת הערכה" }).click();
  await page.waitForURL((url) => url.searchParams.get("stage") === "day_selection");

  const { evaluations } = await readFile(request, candidate.id);
  expect(evaluations).toHaveLength(1);
  expect(evaluations[0]).toMatchObject({ final_score: 83, final_feedback: "E2E הערה מסכמת", passed: false });
  expect(Object.values(evaluations[0].scores_data)).toEqual(Array(count).fill(4));
  expect(evaluations[0].weighted_score).not.toBeNull();
});

test("AG-15 the prep-day evaluation saves, and saving again updates it", async ({ request, candidate }) => {
  const body = {
    candidateId: candidate.id,
    mikraScore: 70,
    conversationScore: 4,
    conversationFeedback: "E2E שיחה",
    socialDynamicsScore: 3,
    socialDynamicsFeedback: "E2E דינמיקה",
    generalImpression: "E2E התרשמות",
    passed: true,
  };
  await save(request, "post", "/api/agam/prep-day", body);
  await save(request, "post", "/api/agam/prep-day", { ...body, mikraScore: 91, passed: false });

  const { prepDays } = await readFile(request, candidate.id);
  expect(prepDays).toHaveLength(1);
  expect(prepDays[0]).toMatchObject({ mikra_score: 91, general_impression: "E2E התרשמות", passed: false });
});

test("AG-16 the סמ״ח evaluation saves with the weighted score", async ({ request, candidate }) => {
  await save(request, "post", "/api/agam/smach", {
    candidateId: candidate.id,
    professionalScores: { mikraot: 80, commander: 100, range: 1 },
    professionalFeedback: { mikraot: "E2E מילולי" },
    keyPoints: "E2E נקודות",
    decision: "מומלץ בהסתייגות",
    decisionReasoning: "E2E נימוק",
    passed: true,
  });
  const { smach } = await readFile(request, candidate.id);
  expect(smach).toHaveLength(1);
  // (80×30 + 100×10) / 40 = 85; the range is pass/fail and does not count.
  expect(smach[0]).toMatchObject({ weighted_score: 85, key_points: "E2E נקודות", decision: "מומלץ בהסתייגות" });
  expect(smach[0].professional_scores).toEqual({ mikraot: 80, commander: 100, range: 1 });
});

test("AG-17 exam results save, and an invalid value is refused", async ({ request, candidate }) => {
  const url = `/api/agam/candidates/${candidate.id}/exam-results`;
  await save(request, "put", url, {
    results: [
      { testKey: "fitness_run_1", value: "12:30" },
      { testKey: "fitness_strength_1", value: "45" },
      { testKey: "weapon_test_1", value: "88" },
    ],
  });
  const bad = await request.put(url, { data: { results: [{ testKey: "fitness_run_1", value: "12:99" }] } });
  expect(bad.status()).toBe(400);

  const { examResults } = await readFile(request, candidate.id);
  const byKey = Object.fromEntries(examResults.map((row) => [row.test_key, row]));
  expect(byKey.fitness_run_1.run_time).toBe("12:30");
  expect(byKey.fitness_strength_1.count).toBe(45);
  expect(Number(byKey.weapon_test_1.score)).toBe(88);
});

test("AG-18 personal details and questionnaire answers save and show in the file", async ({ page, request, candidate }) => {
  const url = `/api/agam/candidates/${candidate.id}`;
  await save(request, "patch", url, {
    command: "E2E פיקוד מעודכן",
    dapar: 60,
    release_date: "2027-05-01",
    questionnaire_data: { e2e_answer: "תשובת בדיקה", e2e_list: ["א", "ב"] },
  });
  // A later save of one field must not wipe the others.
  await save(request, "patch", url, { planning_index: 3 });

  const { candidate: stored } = await readFile(request, candidate.id);
  expect(stored).toMatchObject({ command: "E2E פיקוד מעודכן", dapar: 60, planning_index: 3 });
  expect(String(stored.release_date)).toContain("2027-05-01");
  expect(stored.questionnaire_data).toEqual({ e2e_answer: "תשובת בדיקה", e2e_list: ["א", "ב"] });

  await expectScreen(page, `/agam/candidates/${candidate.id}`);
  await expect(page.locator("body")).toContainText("E2E פיקוד מעודכן");
});
