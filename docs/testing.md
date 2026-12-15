# Testing — what runs where

Goal: very fast rounds of **develop → check on dev → ship to production → check production**,
with as little manual checking as possible and no risk to real data.

## The loop

| Step | Where | What runs | Who | Blocks? |
|---|---|---|---|---|
| 1. Develop | local (`npm run dev`) | `npx tsc --noEmit`, `npm run lint`, manual check of the changed screen | developer / agent | yes, before push |
| 2. Push to `dev` | GitHub → Vercel preview → `dev.etur.rabaz.co.il` | `vercel build` (type-check + build), then `scripts/smoke.mjs` on the preview | `deploy-preview-dev.yml` | the run fails if smoke fails |
| 3. Check on dev | `dev.etur.rabaz.co.il` | the user stories of the changed area, by hand for now (later automated, see below) | Yoel / the requester | decides on merge |
| 4. Merge `dev` → `main` | GitHub → Vercel production | production build | `deploy-production.yml` | — |
| 5. Check production | `etur.rabaz.co.il` | `scripts/smoke.mjs --expect-commit` (waits for the new deploy, then 12 read-only checks) | `deploy-production.yml` job "Smoke checks on production" | red run = roll back (redeploy the previous commit) |
| 6. Keep watching | production | `/api/health` every 15 minutes, one retry | `uptime.yml` | a failed run emails the alert |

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
3. **Write** flows (records named `E2E …`, deleted at the end) run only with the repo variable
   `E2E_ALLOW_WRITES=1`.

The tests refuse to run against production or a local server.

## Setup still needed

- `dev.etur.rabaz.co.il` is behind Vercel deployment protection: CI passes it with the
  `VERCEL_AUTOMATION_BYPASS_SECRET` repo secret (set). People without a Vercel account
  (Baruchi, Rabbi Kobi) see a Vercel login page instead of the app.
- **Production smoke and uptime start working once these workflows are on `main`.**
- Uptime alerts are GitHub failure emails (to whoever last changed `uptime.yml`). To get them,
  keep *Actions* notifications on in GitHub → Settings → Notifications.

## Run by hand

```
node scripts/smoke.mjs http://localhost:3000
node scripts/smoke.mjs https://etur.rabaz.co.il
node scripts/smoke.mjs https://etur.rabaz.co.il --health-only
```
