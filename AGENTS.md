<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Coding agents — Etur-tasks

## Factory pilot (read first)

Org AI Software Factory pilot lives in this repo. Full charter:

→ **[`docs/ai-software-factory/FACTORY.md`](docs/ai-software-factory/FACTORY.md)**

Hard rules:

1. **Product assistant ≠ coding agent.** Do not wire `src/modules/assistant/` ("לא נייהוז") into PR / Jira coding automation.
2. Prefer the existing loop: `dev-feedback` → Kobi approve → Jira ETUR → PR → Actions deploy → close ticket.
3. Do not fork this monolith as an org-wide template until stage 7 in `FACTORY.md` is proven.
4. Git commits: human identity only (`liad07` / session override) — never Cursor Agent authorship.
5. Never commit `.env*` or secrets.

## Read before changing behavior

→ **[`docs/system-map.md`](docs/system-map.md)** — modules, roles, data model, glossary (preferred terms) and known inconsistencies. Use the preferred terms in UI text; update the map when you add or rename a concept.

## Layout (for coding agents)

| Area | Path |
|------|------|
| App Router + APIs | `src/app/` |
| Product modules | `src/modules/{tasks,malshabim,nagadim,dovrut,agam}/` |
| Module registry | `src/shared/modules/registry.ts` |
| Dev-feedback (factory intake) | `src/modules/dev-feedback/`, `src/components/dev-feedback/` |
| Product assistant (not coding factory) | `src/modules/assistant/` |
| Jira | `src/services/jira.service.ts` |
| Migrations | `supabase/migrations/` (+ manual Actions workflow) |
| Deploy | `.github/workflows/deploy-production.yml` → `platform-workflows@v1` |

Thin API routes; business logic in `modules/*/services` or `src/services/*`.

## Signing in while you work (no Google)

Local `npm run dev` against the dev Neon DB: open `http://localhost:3000/api/dev/login?next=/agam` in the browser pane and you are signed in as the dev user "E2E בדיקות" (platform admin). Use `?as=<email>` for another dev user. It only exists with `next dev`, off Vercel, with a `.env.local` that sets `IS_LOCAL=1`, `DEV_LOGIN=1` and `DEV_LOGIN_DB_HOST` equal to the active database host (the dev Neon DB), on localhost; everywhere else it is 404. The local login page also shows a "כניסת פיתוח" button then. Never point a local server at the production database — sign-in cookies on localhost are shared across ports.

## Verify before claiming done

- `npm run lint` (and `npm run build` when touching app-critical paths)
- Manual check of the relevant screen when UI/API behavior changes
