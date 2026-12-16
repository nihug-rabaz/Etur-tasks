# 10X plan — Etur-tasks

Measured 15.12.2026. "10X" = a user in Israel waits a tenth of what they wait today, the system looks like
one product, and changes ship daily without breaking anything.

## Where the time goes today (measured)

| What | Number | How measured |
|---|---|---|
| Any request from Israel, even one that never touches the DB (401) | **~0.5 s** | `curl` TTFB to `etur.rabaz.co.il/api/profile`, 5 runs |
| Why | request enters Vercel in **Frankfurt**, runs in **Tokyo** (next to the Supabase DB), comes back | `X-Vercel-Id: fra1::hnd1::…` |
| DB time inside Tokyo | **46 ms** for a trivial query incl. connect | `/api/health` `dbMs` on production |
| Requests the browser sends on one officers screen | **5–8** (page + roles, profile, assistant access, font scale, session, dev-feedback, then the screen's own data) | local server with `DB_QUERY_LOG=1` |
| Queries for the officers home page | 7, one round each | same |

**Breakdown (measured after running dev in Frankfurt next to its DB, TTFB from Israel, fresh connection):**

| Request | TTFB |
|---|---|
| Static file from Vercel's CDN (no code) | 0.23–0.46 s |
| `/api/health` on dev — function + DB both in Frankfurt | ~0.40 s |
| `/api/health` on production — function + DB in Tokyo | ~0.50–0.60 s |

So per request: ~0.25 s is network + connection setup from here, ~0.15–0.2 s is running the function,
and the Tokyo leg adds only ~0.15 s. The database itself is 3–30 ms. **Moving to Europe is worth ~30%
per request, not 5×.** The big wins are fewer round trips per screen and fewer clicks per task.

## The levers, biggest first

| # | Lever | Expected gain | Risk | Needs |
|---|---|---|---|---|
| 1 | **Fewer round trips per screen**: the shell's 5–6 side requests come from the layout instead (one HTML response); screens get their first data from the server, not a fetch after load | ~0.5–1.5 s per screen | low | — |
| 2 | **Move DB + functions to Europe** (Frankfurt) | ~0.15 s per request (~30%) | medium: data move + a short maintenance window | decision; not urgent. Dev already runs this way (Neon + `fra1`) |
| 3 | **One design language** (tokens + 12 shared components, `docs/design-audit.md`), officers app first | looks like one product; faster to build every next screen | low per screen | glossary answers from Rabbi Kobi for the words |
| 4 | **Flow tests on dev** (Playwright: the user stories) | ship daily without fear | low | a test user + `NEXTAUTH_SECRET` as a preview-only GitHub secret |
| 5 | Auth chain caching (stability review #1), dashboard queries in parallel (#15) | tens of ms per request | low | — |

## Order

1. **Now (no decision needed):** lever 1 on the officers app, then the shell for all pages.
2. **Later, if still worth it:** lever 2. Dev already runs in Frankfurt, so it can be compared side by side.
3. **Design:** tokens + shared components on dev, officers app redesigned as the flagship and shown to
   Rabbi Kobi; other modules follow (`docs/design-audit.md` §6).
4. **Tests:** Playwright flows run after every dev deploy, beside the smoke checks.

## How to measure

- Server: run the dev server with `DB_QUERY_LOG=1` (launch config `etur-dev-querylog`) — one log line per query.
- Network: `curl -w "%{time_starttransfer}"` against the page or API; `/api/health` reports `dbMs`.
- Before/after numbers go in this file.

## Results so far

- Lever 1 (shell data with the page): officers main 7 → 2 browser requests, candidate file 10 → 2, home 5 → 1.
- Lever 4: flow tests run after every dev deploy (40 checks incl. signed-in screens, as the dev-only user
  "E2E בדיקות"). First signed-in run found a real bug (tasks calendar / archive rendered differently on the
  UTC server and in Israel time) — fixed.

## Ideas for later (proposed, not decided)

- **Protect `main`** so production only takes changes from `dev`, after its checks pass: require a PR,
  a check that fails unless the PR comes from `dev`, required status = the dev deploy + flow tests, no
  force-push / delete; admins can bypass in an emergency. Reason: anyone with repo access can push straight
  to production today. (2026-12-16: decided — the check and the ruleset file are in the repo; an org admin applies `docs/github/main-ruleset.json`, see docs/testing.md.)
- **Deep health check in production**: a token-protected endpoint that runs one read-only query per module
  and reports ok/fail per module — after every production deploy and in the 15-minute uptime check. The
  token opens no user and changes nothing (safer than signing tests in to production).
- **Read-only signed-in checks on production** with a view-only user and its own sign-in mechanism — only if
  dev-only tests keep missing data-dependent bugs.
