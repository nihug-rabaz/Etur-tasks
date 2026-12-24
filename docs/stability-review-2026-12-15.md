# Stability review — 15.12.2026

Review of the whole app after the production DB incidents (EMAXCONNSESSION, hung requests on the
transaction pooler, password rotation). Items marked **done** shipped to production on 15.12.
The rest need a decision: severity, risk of the fix, and rough effort are listed for each.

## Done (in production)

| # | Fix | Commit |
|---|---|---|
| — | DB client: Supabase transaction pooler (6543) with `max_pipeline: 1`, `max: 3` — ends EMAXCONNSESSION without the pipelining hang | `96692d9` |
| — | sharp/libvips traced into server functions (todolist card images on Vercel) | `20928c2` |
| 2 | **Security:** impersonation cookie honored only for an admin acting as a non-admin | `004dd96` |
| 3 | DB error in the next-auth `jwt` callback no longer logs everyone out; approval/role re-read at most once a minute | `672221c` |
| 4 | Morning summary runs only in the hour after its time (was every 10 min until midnight) | `68adbdb` |
| 12 | `maxDuration` on crons, cycle reset and assistant chat | `e0f14ae` |
| 7 | Dev-feedback pending: one attachment query instead of one per row; polls only when visible | `debf208` |
| 8 | Push-status poll every 5 min while visible (was 30s in every tab) | `debf208` |
| 6 (part) | Task chat polls only while visible | `debf208` |

Checked and **not a problem**: functions already run in `hnd1` (Tokyo) next to the DB — the `fra1`
in logs is the edge entry region (`vercel inspect` shows `[hnd1]` on every function).

## To decide

| # | Issue | Severity | Fix risk | Effort | Proposed fix |
|---|---|---|---|---|---|
| 1 | Auth chain re-queries the DB many times per request (session → profile → real profile → admin `count(*)` → impersonation snapshot → layout profile) | high | medium | M | `React.cache` on `resolveRealAuthenticatedUserId` / `getSnapshot`; drop `ensureAnyAdminExists` from the hot path (do it at sign-in); reuse the loaded profile in `getSnapshot`. Touches every page. |
| 5 | `/api/tasks/changes` (every 8s per visible tab) aggregates all tasks before filtering; no index on `tasks(updated_at)` | high | low | S–M | Migration `create index on tasks(updated_at)`; select changed ids first (`updated_at > since … limit 100`), then join only those; interval 15s. |
| 6 | Task chat `canAccessTask` does N+1 (per subtopic: profile + access context) | high | low | S | Single `exists(...)` join on `task_subtopics` × `user_subtopic_permissions`; pass the access context in. |
| 10 | Notifications on chat messages run inline and sequentially (OneSignal 12s timeout, email per recipient); Jira/Telegram calls have no timeout | medium | low | S | `after()` from `next/server` for notifications; parallel per recipient (cap 5); `AbortSignal.timeout` for Jira/Telegram. |
| 13 | Agam notifications cron: sequential sends; unsubscribed candidates retried every 10 min forever; log written after send (double-send risk on overlap); full-log scan with `split_part` | medium | low | S | Reserve the log row first, release on failure; record "not subscribed"; batches of 10; filter log by candidate ids. |
| 14 | Reminders "due tomorrow" scans the `task_details` view with a non-indexable predicate every tick | medium | low | S | Range predicate on `tasks.due_date`; bulk-check `notification_deliveries` with `key = any(...)`. |
| 15 | Dashboard loads 7–8 independent queries sequentially; unbounded tasks query | medium | low | S | `Promise.all` for domains/subtopics/projects/tasks; fold assignees into the tasks query. |
| 16 | `notification_media` stores base64 images in Postgres; cleanup is fire-and-forget | medium | medium | M | Move to Vercel Blob / Supabase Storage, or `await` cleanup / do it in the cron. |
| 18 | sharp/libvips (~30MB) traced into **every** function (60MB bundles) | medium | medium | S | Scope `outputFileTracingIncludes` to the routes that render images. Risk: missing one route brings back the sharp error — needs a list of every caller of `notifyDailyDigest`/image rendering. |
| 17 | Runtime DDL (`ensureSchema`) on cold start in dev-feedback, notification images, assistant | low | low | S | Rely on migrations; remove runtime DDL. |
| 19 | Unbounded tables: `notification_deliveries`, `agam_notification_log`, `dovrut_news_seen` | low | low | S | Daily purge of rows older than 60 days. |
| 21 | Dovrut news cron: per-article inserts; `fetch` without timeout | low | low | S | Multi-row insert; `AbortSignal.timeout`. |
| 22 | App shell calls `/api/auth/session`, `/api/profile`, `/api/modules/roles` on mount although the layout has the data | low | low | S | Pass as props from `layout.tsx`. |
| — | Postgres `statement_timeout` | medium | medium | S | Needs a test that the Supabase transaction pooler accepts the startup parameter before enabling. |

Effort: S ≈ under an hour, M ≈ a few hours.

## Suggested order

1. #5 + #6 (polling cost — biggest steady load), with the `tasks(updated_at)` index.
2. #13 + #14 (cron correctness and load).
3. #1 (auth chain) — biggest per-request win, but touches every page; do on the preview first.
4. #10, #15, then the low items.
