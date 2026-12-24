# Flow tests (Playwright) — dev only

Automated versions of the flows in [`docs/use-cases.md`](../docs/use-cases.md). They run against the
dev preview **https://test.etur.rabaz.co.il** (its own Neon database) after every push to `dev`
(`.github/workflows/deploy-preview-dev.yml`, step "Flow tests on the preview").

**Never against production or a local server** — a local `npm run dev` uses the production DB.
`e2e/env.ts` refuses any host but the dev alias / `*.vercel.app`, and `e2e/global-setup.ts` refuses a
target whose `/api/health` does not report `dbProvider: "neon"`.

## Files

| File | What |
|---|---|
| `public.spec.ts` | Signed-out flows (redirects, sign-in pages, public officers links, APIs refuse with 401) |
| `platform.spec.ts`, `agam.spec.ts`, `tasks.spec.ts`, `modules.spec.ts` | Signed-in, read-only. Each test skips itself if the test user lacks the module role |
| `agam-write.spec.ts` | Officers saves: each test creates an `E2E …` candidate, saves (interview, evaluations, exam results, details), reads it back, deletes it. Only with `E2E_ALLOW_WRITES=1` (on in CI) |
| `global-setup.ts` | Health/DB guard, then mints the NextAuth session cookie for the test user |
| `helpers.ts` | `test` with an `access` fixture (roles), `expectScreen()` (page really rendered) |

## Sign-in without Google

Google sign-in can't be automated, so `global-setup.ts` creates the session cookie the app itself
would set after a Google sign-in: a NextAuth JWT (`next-auth/jwt` `encode`) with the test user's
`userId`, `email` and `isApproved`, encrypted with the dev deployment's `NEXTAUTH_SECRET`. The app
re-reads approval and role from the DB on the first request, so the user's real rights apply.

Settings (environment variables; nothing is printed):

| Variable | Needed | What |
|---|---|---|
| `E2E_NEXTAUTH_SECRET` | for signed-in tests | `NEXTAUTH_SECRET` of the **dev/preview** deployment. In CI it falls back to the value `vercel pull` wrote to `.vercel/.env.preview.local` |
| `E2E_USER_EMAIL` | for signed-in tests | E-mail of the test user's profile in the dev DB |
| `E2E_USER_ID` | optional | Its `profiles.id`. Without it the id is looked up by e-mail in the dev DB (`E2E_DATABASE_URL`, or `DATABASE_URL` from the pulled env file in CI; a Supabase URL is refused) |
| `VERCEL_AUTOMATION_BYPASS_SECRET` | if dev is behind Vercel protection | sent as `x-vercel-protection-bypass` |
| `E2E_ALLOW_WRITES` | optional | `1` turns on the write tests. CI sets it; off by default when you run by hand |
| `E2E_BASE_URL` | optional | default `https://test.etur.rabaz.co.il`; only the dev alias or a `*.vercel.app` preview is accepted |

Without the sign-in settings the signed-in tests are **skipped** (CI shows a warning); public tests
still run.

## Run by hand

```
npx playwright install chromium
npm run e2e:public
npm run e2e
```

For signed-in runs locally, set the variables in your shell first (never in a committed file).
Reports: `playwright-report/` (open with `npx playwright show-report`).

## Rules for new tests

- Read-only first. A test that writes creates its own records named `E2E …`, deletes them in
  `finally`, and sweeps leftovers from earlier crashed runs.
- Don't depend on exact counts or names of dev data — it changes (demo data is added there).
- Don't create anything that notifies people (tasks notify all admins; dovrut sends WhatsApp links)
  until notifications are off for E2E records — see the end of `docs/use-cases.md`.
- Prefer roles, headings and visible text as locators. Add a `data-testid` only when there is no
  stable text, and list it in the PR.
