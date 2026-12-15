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

So the floor is distance, not the database or the code. Shaving queries saves milliseconds; removing
round trips and moving closer saves seconds.

## The levers, biggest first

| # | Lever | Expected gain | Risk | Needs |
|---|---|---|---|---|
| 1 | **Move DB + functions to Europe** (Frankfurt). Every request ~0.5 s → ~0.1 s | **~5×** on every click | medium: data move + a short maintenance window | **decision** (Supabase project region is fixed at creation → new project in eu-central-1, copy data, switch `DATABASE_URL`, set Vercel function region `fra1`) |
| 2 | **Fewer round trips per screen**: the shell's 5–6 side requests come from the layout instead (one HTML response); screens get their first data from the server, not a fetch after load | ~1–2 s per screen | low | — |
| 3 | **One design language** (tokens + 12 shared components, `docs/design-audit.md`), officers app first | looks like one product; faster to build every next screen | low per screen | glossary answers from Rabbi Kobi for the words |
| 4 | **Flow tests on dev** (Playwright: the user stories) | ship daily without fear | low | a test user + `NEXTAUTH_SECRET` as a preview-only GitHub secret |
| 5 | Auth chain caching (stability review #1), dashboard queries in parallel (#15) | tens of ms per request | low | — |

## Order

1. **Now (no decision needed):** lever 2 on the officers app, then the shell for all pages.
2. **Decision this week:** lever 1. Neon dev DB is already in Frankfurt, so the app can be measured there
   on dev before production moves.
3. **Design:** tokens + shared components on dev, officers app redesigned as the flagship and shown to
   Rabbi Kobi; other modules follow (`docs/design-audit.md` §6).
4. **Tests:** Playwright flows run after every dev deploy, beside the smoke checks.

## How to measure

- Server: run the dev server with `DB_QUERY_LOG=1` (launch config `etur-dev-querylog`) — one log line per query.
- Network: `curl -w "%{time_starttransfer}"` against the page or API; `/api/health` reports `dbMs`.
- Before/after numbers go in this file.
