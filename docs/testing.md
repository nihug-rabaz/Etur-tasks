# Testing — what runs where

Goal: very fast rounds of **develop → check on dev → ship to production → check production**,
with as little manual checking as possible and no risk to real data.

## The loop

| Step | Where | What runs | Who | Blocks? |
|---|---|---|---|---|
| 1. Develop | local (`npm run dev`) | `npx tsc --noEmit`, `npm run lint`, manual check of the changed screen | developer / agent | yes, before push |
| 2. Push to `dev` | GitHub → Vercel preview → `test.etur.rabaz.co.il` | `vercel build` (type-check + build), then `scripts/smoke.mjs` and the flow tests on the preview | `deploy-preview-dev.yml` | the run fails if any of them fails |
| 3. Check on review | `git push origin origin/dev:review` → `dev.etur.rabaz.co.il` | `vercel build`, `scripts/smoke.mjs` (`deploy-review.yml`), then the user stories of the changed area, by hand | Yoel / the requester | decides on merge |
| 4. Merge `dev` → `main` | GitHub → Vercel production | production build | `deploy-production.yml` | — |
| 5. Check production | `etur.rabaz.co.il` | `scripts/smoke.mjs --expect-commit` (waits for the new deploy, then 13 read-only checks, including that the dev sign-in is closed) | `deploy-production.yml` job "Smoke checks on production" | red run = roll back (redeploy the previous commit) |
| 6. Keep watching | production | `/api/health` every 15 minutes, one retry | `uptime.yml` | a failed run emails the alert |

## Two previews: dev and review

| Branch | Address | For |
|---|---|---|
| `dev` | `test.etur.rabaz.co.il` | us: every push, all the tests |
| `review` | `dev.etur.rabaz.co.il` | Rabbi Kobi and others who check: moves only when we decide to show a version |

- `review` only ever moves forward to a commit that passed on `dev`; never commit to it directly.
- **Both use the same Neon DB.** Data and migrations reach both at once, so a migration must not break the
  version that is still on `review`.
- Vercel → Settings → Environment Variables: `DATABASE_URL`, `NEXTAUTH_URL` and `NEXTAUTH_SECRET` are set per branch.

## Two kinds of checks, on purpose

- **Read-only checks (smoke)** — never sign in, never write. Safe on production, so they run on
  **both** dev and main. They catch: site down, DB down or slow, broken build, an API that
  crashes (500) instead of refusing (401), missing static files, broken sign-in configuration.
- **Flow checks (user stories)** — sign in, click through a flow, save data. They run **only on dev**.
  Since 15.12.2026 dev has its own database (the old Neon DB, eu-central-1; branch-scoped
  `DATABASE_URL` for Preview / `dev` in Vercel), so writes on dev never touch production.
  `/api/health` reports `dbProvider` (`neon` on dev, `supabase` on production) to confirm it.
- **Migrations go to both databases:** production (Supabase MCP or the apply script) and the dev
  Neon DB. Neon's data is an old copy — fine for testing, not a mirror of production.

## Flow tests (dev only) — `e2e/`

The flows are listed in [`docs/use-cases.md`](use-cases.md) (per module and role, with priority) and
automated with Playwright in `e2e/` — see [`e2e/README.md`](../e2e/README.md). They run in
`deploy-preview-dev.yml` right after the smoke checks:

1. **Public** flows always run (redirects, sign-in pages, officers' public links, APIs refuse with 401).
2. **Signed-in, read-only** flows run when the test-user secrets exist: CI signs in without Google by
   minting a NextAuth session cookie for the test user with the dev deployment's `NEXTAUTH_SECRET`.
   Missing secrets → skipped with a warning, not a failure.
3. **Write** flows (records named `E2E …`, deleted at the end) run only with
   `E2E_ALLOW_WRITES=1`, which the workflow sets.

The tests refuse to run against production or a local server.

## Setup still needed

- If Vercel deployment protection is turned on for the previews, CI passes it with the
  `VERCEL_AUTOMATION_BYPASS_SECRET` repo secret (set), and people without a Vercel account
  (Baruchi, Rabbi Kobi) see a Vercel login page instead of the app. It is off now (checked 24.12.2026).
- **Production smoke and uptime start working once these workflows are on `main`.**
- Uptime alerts are GitHub failure emails (to whoever last changed `uptime.yml`). To get them,
  keep *Actions* notifications on in GitHub → Settings → Notifications.

## Dev data (Neon)

- Local `npm run dev` can point at the dev Neon database too (`DATABASE_URL` in `.env.local`; keep the production line commented next to it). Then nothing you click locally touches real data.
- `node scripts/sync-users-to-dev.mjs` — copies users and their module roles from production (read-only) into dev, so people sign in to dev with their real permissions. Needs `SOURCE_DATABASE_URL` (production) and `DATABASE_URL` (Neon). Prints counts only.
- `node scripts/seed-agam-demo.mjs [--reset]` — an officers cycle in progress ("מחזור הדגמה") with 15 fictional candidates, for live demos. Refuses any non-Neon database.

## Dev sign-in for agents

`/api/dev/login` signs a browser in without Google — local `next dev` only, off Vercel, with a `.env.local` that sets `IS_LOCAL=1`, `DEV_LOGIN=1` and `DEV_LOGIN_DB_HOST` (must equal the active `DATABASE_URL` host — the dev Neon DB). 404 anywhere else, including the dev preview; the login page shows a "כניסת פיתוח" button only when it works. Default user: `DEV_LOGIN_EMAIL` (`e2e@etur.test`, "E2E בדיקות", platform admin in the dev DB). The CI flow tests sign in the same user through the dev `NEXTAUTH_SECRET`.

## Run by hand

```
node scripts/smoke.mjs http://localhost:3000
node scripts/smoke.mjs https://etur.rabaz.co.il
node scripts/smoke.mjs https://etur.rabaz.co.il --health-only
```

## main is protected (ruleset)

Production (main) takes changes only through a **PR from `dev`**, after:
- **Only dev may merge to main** (`.github/workflows/main-only-from-dev.yml`) — fails any PR whose source isn't `dev`;
- **Deploy preview to dev.etur.rabaz.co.il** — the `dev` deploy + smoke + flow tests on that same commit
  (the check kept its old name; the deploy itself is on `test.etur.rabaz.co.il`).

No force-push, no deleting main. Org / repo admins can bypass in an emergency.
The rule itself: `docs/github/main-ruleset.json`. An admin of `nihug-rabaz` applies it once:
`gh api -X POST repos/nihug-rabaz/Etur-tasks/rulesets --input docs/github/main-ruleset.json`
(or Settings → Rules → Rulesets → New branch ruleset, same settings).
