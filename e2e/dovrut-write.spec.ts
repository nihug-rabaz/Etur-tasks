/**
 * Dovrut write flows (docs/use-cases.md: DV-6). Run only with E2E_ALLOW_WRITES=1.
 * The test creates its own item named "E2E …" and purges it afterwards, with its file. Creating an
 * item notifies nobody. Leftovers of crashed runs are swept once they are an hour old.
 */
import type { APIRequestContext } from "@playwright/test";
import { E2E_PREFIX, e2eEnv, expect, expectScreen, getJson, test as base } from "./helpers";

type Item = { id: string; name: string; created_at: string; draft_videos: string[] | null };

const SWEEP_AFTER_MS = 60 * 60 * 1000;
const VIDEO_BYTES = 12 * 1024 * 1024;

const purge = (request: APIRequestContext, id: string) =>
  request.delete(`/api/dovrut/concepts/${id}?purge=1`);

const test = base.extend<{ item: Item }>({
  // The opening intro covers the screen until it is dismissed, so mark it as already seen.
  page: async ({ page }, provide) => {
    await page.addInitScript(() => sessionStorage.setItem("etur-intro-dismissed", "1"));
    await provide(page);
  },
  item: async ({ access, request }, provide) => {
    test.skip(!e2eEnv.allowWrites, "write tests are off (set E2E_ALLOW_WRITES=1)");
    test.skip(!access.has("dovrut", ["admin"]), "test user is not a dovrut admin");

    const { items } = await getJson<{ items: Item[] }>(request, "/api/dovrut/concepts");
    for (const old of items) {
      const age = Date.now() - new Date(old.created_at).getTime();
      if (old.name.startsWith(E2E_PREFIX) && age > SWEEP_AFTER_MS) await purge(request, old.id);
    }

    const res = await request.post("/api/dovrut/concepts", {
      data: { name: `${E2E_PREFIX}סרטון ${Date.now()}`, type: "social_media", content_type: "video" },
    });
    expect(res.status(), await res.text()).toBe(201);
    const { concept } = (await res.json()) as { concept: Item };
    try {
      await provide(concept);
    } finally {
      expect((await purge(request, concept.id)).status(), "the test item is purged").toBe(200);
    }
  },
});

// The browser uploads straight to the blob store, which refuses requests with foreign headers.
test.use({ extraHTTPHeaders: {} });

test("DV-6: a video larger than the server accepts is uploaded and plays", async ({
  page,
  request,
  playwright,
  item,
}) => {
  await expectScreen(page, `/dovrut/items/${item.id}`);

  // Not a real film: an MP4 header and filler. Storing and serving it is what is tested.
  const video = Buffer.alloc(VIDEO_BYTES, 7);
  Buffer.from([0, 0, 0, 24]).copy(video, 0);
  video.write("ftypisom", 4, "latin1");
  await page
    .getByLabel("קובץ וידאו")
    .setInputFiles({ name: "e2e.mp4", mimeType: "video/mp4", buffer: video });
  await expect(page.getByRole("button", { name: "החלפת הסרטון" })).toBeVisible({ timeout: 45_000 });

  const { concept } = await getJson<{ concept: Item }>(request, `/api/dovrut/concepts/${item.id}`);
  expect(concept.draft_videos).toHaveLength(1);
  const path = `/api/dovrut/files/${concept.draft_videos![0]}`;

  const part = await request.get(path, { headers: { range: `bytes=0-99` } });
  expect(part.status()).toBe(206);
  expect(part.headers()["content-range"]).toBe(`bytes 0-99/${VIDEO_BYTES}`);
  expect((await part.body()).equals(video.subarray(0, 100))).toBe(true);

  // Without this a new context inherits the signed-in cookies of the project.
  const visitor = await playwright.request.newContext({
    baseURL: e2eEnv.baseURL,
    storageState: { cookies: [], origins: [] },
  });
  expect((await visitor.get(path)).status(), "closed to signed-out visitors").toBe(401);
  await visitor.dispose();
});
