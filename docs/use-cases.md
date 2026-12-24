# Use cases — the flows the automated tests protect

Catalog of the key user flows, per module and role. Each one has steps and an expected result,
and a priority:

- **P1** — daily work; a break here stops the team. Automated first.
- **P2** — important but weekly / admin work.
- **P3** — nice to have.

The **Test** column points at the Playwright test that covers it (`e2e/…`), or says what blocks it.
Tests run **only against dev** (`https://test.etur.rabaz.co.il`, its own Neon DB) — see
[`docs/testing.md`](testing.md) and [`e2e/README.md`](../e2e/README.md).

Terms follow the glossary in [`docs/system-map.md`](system-map.md) §4. User stories 1–7 come from
[`docs/kobi-meeting-pack.md`](kobi-meeting-pack.md) §4 (marked *KS-n*).

Kinds of test:
- **public** — no sign-in. Safe anywhere (also covered by `scripts/smoke.mjs`).
- **read** — signed in as the test user, only reads.
- **write** — signed in, creates its own records named `E2E …` and deletes them at the end.
  Runs only when `E2E_ALLOW_WRITES=1` (set in the dev workflow).

---

## 0. Platform — sign-in and access

| ID | Pri | Role | Flow (steps) | Expected | Test |
|---|---|---|---|---|---|
| PL-1 | P1 | visitor | Open `/` without a session | Redirect to `/login` | public · `e2e/public.spec.ts` |
| PL-2 | P1 | visitor | Open a deep link (`/agam/cycles`) without a session | Redirect to `/login?callbackUrl=/agam/cycles` (returns there after sign-in) | public |
| PL-3 | P1 | visitor | Open `/login` | Page renders with the Google sign-in button; Google provider configured | public |
| PL-4 | P1 | visitor | Call a protected API (`/api/profile`, `/api/tasks/changes`, `/api/agam/cycles`…) | 401/403, never 500 | public |
| PL-5 | P1 | approved user | Sign in (session cookie) → `/api/profile` | Returns the user, approved | read · `e2e/platform.spec.ts` |
| PL-6 | P1 | approved user | `/api/modules/roles` | Lists the user's module roles; each module page the user has opens without an error | read |
| PL-7 | P2 | new user | First Google sign-in | Profile created as pending; admins notified; user sees `/pending-approval` | not automatable (Google) |
| PL-8 | P2 | admin | Approve a pending user in `/admin/users` | User gets in on next request (≤1 min) | — (needs a second test user) |
| PL-9 | P2 | admin | "View as user" (impersonation) of a non-admin | Screens show that user's data; admin can't impersonate another admin | — |
| PL-10 | P3 | any | "משימה לפיתוח" — report a bug with a screenshot | Appears as pending for Rabbi Kobi | — (writes to Jira flow) |
| PL-11 | P1 | visitor | Open a notification link (`…?push=1`), also through `/login` | No intro; the page itself opens. A normal entry still shows the intro | public · `e2e/public.spec.ts` |

## 1. Officers (קצינים / agam) — start here

Roles in the module: **רמ״ד** (`ramad`, shown as "מנהל"), **admin**, **מעריך** (`user`, only the
active cycle), **viewer**, **מועמד** (`candidate`, only "המצב שלי").

### 1a. רמ״ד / admin

| ID | Pri | Flow (steps) | Expected | Test |
|---|---|---|---|---|
| AG-1 | P1 | *KS-2.* Open `/agam` in the morning | Dashboard renders: cycle timeline, candidates with stage and status, gaps | read · `e2e/agam.spec.ts` |
| AG-2 | P1 | Open `/agam/cycles` → open a cycle `/agam/cycles/[id]` | Cycle list renders; cycle page shows its schedule and candidates | read |
| AG-3 | P1 | Open a candidate `/agam/candidates/[id]` | Candidate file renders: details, stage, evaluations, documents, timeline | read |
| AG-4 | P1 | `/api/agam/candidates`, `/api/agam/cycles`, `/api/agam/settings` | 200 with arrays/objects; never 500 | read |
| AG-5 | P1 | Add a candidate (name, personal number, no cycle) → find it in the list → delete it (managers only) | Created (201), listed as unassigned, deleted (gone from the list) | write · `e2e/agam-write.spec.ts` |
| AG-6 | P1 | *KS-2.* Evaluator records "לא עבר" in בוחן נשק for a candidate | Same day the candidate shows as "לא עבר" on the רמ״ד dashboard, without any other action | — (needs a test cycle + evaluation cleanup API; next step) |
| AG-7 | P2 | Ranking `/agam/cycles/[id]/ranking` and בה״ד 1 list `/agam/cycles/[id]/bahad1` | Pages render for the cycle | read |
| AG-8 | P2 | Archive (`/agam/candidates/archive`) | Renders; archived candidates not on the dashboard | read |
| AG-9 | P2 | Set a cycle as **המחזור הפעיל** in settings | Evaluators now see that cycle's candidates only | — (changes shared state on dev; needs a dedicated test cycle) |
| AG-10 | P2 | Set the prep-day (יום מכין) date in a cycle | *KS-3.* The candidate sees the new date in "המצב שלי" | — (needs a linked test candidate account) |
| AG-11 | P2 | Export candidates to Excel | File downloads | — |
| AG-12 | P3 | Edit candidate notifications / process tasks (`/agam/admin`) | Saves | — |
| AG-13 | P1 | Fill the interview form and save, then change it and save again | One interview, with the last values | write · `e2e/agam-write.spec.ts` |
| AG-14 | P1 | Fill the selection-day evaluation form and save | Scores, final score, note and decision are stored | write |
| AG-15 | P1 | Save a prep-day evaluation twice (API) | One evaluation, with the last values | write |
| AG-16 | P1 | Save a סמ״ח evaluation (API) | Stored, with the right weighted score | write |
| AG-17 | P1 | Save exam results (API) | Stored per test; an invalid value is refused (400) | write |
| AG-18 | P1 | Save personal details and questionnaire answers (API) | Stored, shown in the file, and a later save doesn't wipe them | write |

### 1b. מעריך (evaluator)

| ID | Pri | Flow (steps) | Expected | Test |
|---|---|---|---|---|
| AG-20 | P1 | Visitor opens `/agam/evaluator` | Evaluator entry page renders (sign-in button) | public |
| AG-21 | P1 | Visitor opens `/agam/evaluate` | Redirect to `/agam/evaluator` | public |
| AG-22 | P1 | *KS-1.* Signed-in staff opens `/agam/evaluate` | Evaluator portal renders; lists only candidates of **the active cycle** | read (staff view) · `e2e/agam.spec.ts` |
| AG-23 | P1 | *KS-1.* Evaluator opens a candidate `/agam/evaluate/[id]`, fills an evaluation, saves | Evaluation appears in the candidate's file for the רמ״ד | — (needs an evaluator test user + cleanup) |
| AG-24 | P1 | *KS-1.* Evaluator (role `user`) calls `/api/agam/candidates` | Only active-cycle candidates; `archived=1` is 403 | — (needs a second test user with role `user`) |
| AG-25 | P2 | Signed-in approved user without an officers role opens `/agam/evaluator` | "Request sent / pending" state, admins notified | — (writes an access request) |

### 1c. מועמד (candidate)

| ID | Pri | Flow (steps) | Expected | Test |
|---|---|---|---|---|
| AG-30 | P1 | Visitor opens `/agam/login` | Candidate sign-in page renders | public |
| AG-31 | P1 | Visitor opens `/agam/me` | Redirect to `/agam/login` | public |
| AG-32 | P1 | Visitor opens a public registration link `/agam/apply/<unknown>` | "Link not active" (no crash); `/api/agam/public/cycle/<unknown>` = 404 | public |
| AG-33 | P1 | *KS-3.* Candidate signs in → `/agam/me` | Sees current stage, next date, missing documents | — (needs a candidate test user linked by email) |
| AG-34 | P1 | *KS-3.* Candidate uploads a missing document | Document no longer listed as missing | — (same) |
| AG-35 | P2 | Public registration on an active cycle's link `/agam/apply/[slug]` | Candidate created in that cycle | — (would create a candidate in the shared demo cycle; needs a test cycle) |
| AG-36 | P2 | Portal by token `/agam/portal`, `/agam/upload` | Pages render; wrong token is refused | public (render only) |
| AG-37 | P2 | Signed-in staff (no candidate record) opens `/agam/login` | "You are staff" state, no redirect loop | read |

## 2. Tasks (משימות)

Access is per **תת-נושא**: a user sees only tasks and projects in their subtopics.

| ID | Pri | Role | Flow (steps) | Expected | Test |
|---|---|---|---|---|---|
| TK-1 | P1 | staff | Open `/tasks/active` | Active tasks render (filter by status / subtopic / assignee) | read · `e2e/tasks.spec.ts` |
| TK-2 | P1 | staff | Open `/dashboard` | Board renders: domains → subtopics → projects | read |
| TK-3 | P1 | staff | Open `/tasks/upcoming`, `/tasks/archive` | Render | read |
| TK-4 | P1 | staff | `/api/tasks/changes` | 200 | read |
| TK-5 | P1 | staff | *KS-5.* Open a task in a project, assign a person, set a due date | Assignee sees it in "משימות פעילות" and in the morning message; a user without the subtopic doesn't see it | — **blocked:** creating a task pushes/e-mails **all admins** (`notifyTaskOpened`). Needs a "don't notify for E2E" switch or confirmation that push/e-mail are off on dev |
| TK-6 | P1 | assignee | Close a task (status → completed) | Moves to archive; non-assignee non-admin gets "close request" instead | — (same block) |
| TK-7 | P2 | non-assignee | Request to close | Admin sees the close request; approve closes it | — |
| TK-8 | P2 | staff | Task chat: post a message | Message appears; assignees notified | — |
| TK-9 | P2 | staff | Open a project / subtopic / domain page | Renders | read (first one found) |
| TK-10 | P2 | staff | Daily plan (לו״ז יומי) — add a slot | Saved, shown in the daily view | — |

## 3. Malshabim (מלש״בים)

| ID | Pri | Role | Flow (steps) | Expected | Test |
|---|---|---|---|---|---|
| ML-1 | P1 | interviewer | Open `/malshabim`, `/malshabim/waitlist`, `/malshabim/board` | Render | read · `e2e/modules.spec.ts` (if the user has the role) |
| ML-2 | P1 | interviewer | *KS-4.* Pick a מלש״ב from "מחכים לראיון", complete the 4 interview steps, send for approval | Leaves "מחכים לראיון", shows in "ממתינים לאישור" | — (write; needs cleanup API for waitlist + candidate) |
| ML-3 | P1 | manager | *KS-4.* Approve a file in `/malshabim/admin/approvals` | Status = "אושר ושובץ" / "אושר ולא שובץ" | — |
| ML-4 | P2 | interviewer | Edit an approved file | (today: returns to the approval queue — known issue in system-map §5) | — |
| ML-5 | P3 | manager | Statistics `/malshabim/statistics` | Renders | read |

## 4. Nagadim (נגדים)

| ID | Pri | Role | Flow (steps) | Expected | Test |
|---|---|---|---|---|---|
| NG-1 | P1 | staff | Open `/nagadim`, `/nagadim/active`, `/nagadim/positions` | Render | read · `e2e/modules.spec.ts` |
| NG-2 | P1 | staff | *KS-7.* Move a נגד stage by stage to "העברת טפסי גיוס" | Stage counts update | — (write) |
| NG-3 | P1 | staff | *KS-7.* Mark a נגד "לא עבר" | Leaves the pipeline; finished ones not counted in "מועמדים באיתור" (known gap today) | — |
| NG-4 | P2 | staff | Open a position, add a free-text candidate to it | Saved | — |

## 5. Dovrut (דוברות)

Roles: **חפ״ש** (`user`), **מאשר** (`approver`, only the approvals screen), viewer, admin.

| ID | Pri | Role | Flow (steps) | Expected | Test |
|---|---|---|---|---|---|
| DV-1 | P1 | חפ״ש | Open `/dovrut`, `/dovrut/campaigns`, `/dovrut/projects`, `/dovrut/items` | Render | read · `e2e/modules.spec.ts` |
| DV-2 | P1 | approver | Open `/dovrut/approvals` | Only items waiting for this approver | read (render only) |
| DV-3 | P1 | חפ״ש → approvers | *KS-6.* Send an item for approval → רמ״ח → רמ״ט → רבצ״ר | Order enforced; can't mark "פורסם" before רבצ״ר approved | — (write; sends WhatsApp links — needs notification switch-off on dev) |
| DV-4 | P1 | visitor | One-time approval link `/dovrut-approve/<bad token>` | Refused cleanly, no crash | public |
| DV-6 | P1 | חפ״ש | Upload a 12MB video to a סושיאל item | Stored outside the database, plays (byte ranges), closed to signed-out visitors | write · `e2e/dovrut-write.spec.ts` |
| DV-7 | P1 | visitor | Briefing link `/dovrut-briefing/<id>` | Opens without signing in; an unknown or expired one says so (404) | public · `e2e/public.spec.ts` |
| DV-8 | P1 | visitor | Item form link `/dovrut-form/<token>` | Opens without signing in and sends in an item that waits for "קבל אייטם"; an unknown or cancelled link refuses (404) | public · `e2e/public.spec.ts` (refusal only) |
| DV-5 | P2 | חפ״ש | Inquiry subjects, audiences, news | Render | read |

---

## What's needed to automate the "—" rows

1. **A second and third test user on dev** — an evaluator (agam role `user`) and a candidate linked
   by e-mail to a test candidate — for AG-23/24/33/34.
2. **A dedicated test cycle** (`בדיקות אוטומטיות`) on dev, not the active one, so write tests never
   touch the demo cycle (AG-6, AG-9, AG-35).
3. **Notifications off for E2E writes** (TK-5/6, DV-3): either confirm push / e-mail / WhatsApp are
   not configured on the dev deployment, or skip notifications for records whose title starts with
   `E2E `.
