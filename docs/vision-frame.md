# Vision branch — one platform frame (demo, Dec 2026)

**Status:** a prototype to show the commander next to today's system. **Never merge into `dev` or `main` without a separate decision.**
Spec: `docs/ux-logic-gaps.md` (§1 navigation, §2 create, §3 settings). Screenshots and the Hebrew explainer live outside the repo in `vision-preview/`.

## What the frame is

| Piece | File | Notes |
|---|---|---|
| Areas, tabs, crumbs, "חזרה" | `src/components/shell/frame-model.ts` | Tabs = the module definition's `navItems` + `adminNavItems`, so the tab bar and the phone menu always list the same items. Record ids get a name by their list ("תיק מועמד", "פרויקט"). |
| Top bar, module switcher, user menu, area header, phone menu | `src/components/shell/frame.tsx` | Used by `src/components/app-shell.tsx`. |
| One create menu | `src/components/shell/create-menu.tsx` | "+ חדש" at the end of the area header; FAB at the bottom end on phones. Opens the modules' existing drawers (lazy-loaded) or links (malshabim; nagadim inline forms via `#new`). |
| Evaluator / candidate frame | `src/components/shell/focused-shell.tsx` | Same bar, identity, crumbs and "חזרה", no module switching. |
| Module identity | `src/components/shell/area-identity.tsx` + `[data-area]` hues in `src/styles/vision-shell.css` | Hue marks identity only; actions use the one accent. |
| Hubs | `src/components/shell/hub.tsx` | Module "ניהול" tab pages and `/platform`. |
| Design direction | `src/components/shell/direction.tsx`, `direction-script.tsx` | Reuses `<html data-agam-theme>` and `src/modules/agam/theme/themes.css` app-wide: ד by default, ג one click away (`?direction=c|d`). |
| Styles | `src/styles/vision-shell.css` | Plain CSS on the tokens; set `display` in markup, not here (unlayered CSS beats `md:hidden`). |
| Home | `src/components/shell/vision-home.tsx` | Module launcher + the two settings levels above the modules. |

## Logic changes

- `resolveActiveModuleId` no longer files `/admin/*` and `/settings/*` under the tasks module; `resolveShellArea` returns `module | platform | personal | home`.
- Every module ends with one tab "ניהול" (`/tasks/admin`, `/dovrut/admin`, `/agam/admin`, `/malshabim/admin`, `/nagadim/admin`), module admins and platform admins only (`requireModuleAdmin`).
- Platform level: `/platform` (overview), `/platform/users` (the one users screen; `?module=x` filters to a module's members), `/platform/settings`.
  `/admin/users`, `/admin/settings`, `/agam/admin/users`, `/dovrut/admin/users` redirect there. The tasks tab icons moved from platform settings to `/tasks/admin`.
- Personal level: `/settings/profile`, from the user menu, now with notifications (push + Telegram — the Telegram panel was unused before).
- Labels: one verb form "X חדש"; "פורטל מעריכים" → "מעריכים"; tasks module "ניהול משימות" → "משימות"; dovrut tabs reordered and shortened.
- Removed in-page duplicates of create: tasks "יצירה מהירה" / floating "משימה חדשה", dovrut FAB stack, officers header "+" and "מועמד חדש", malshabim home create cards. Contextual "+" inside a project or a cycle stays.
- The old module navs (`AgamSectionNav`, `DovrutSectionNav`, `SideMenu`) are no longer mounted; their files are left in place for the comparison.

## Not done in the prototype

- Inner screens keep their own page headers, so some module homes show the module name twice.
- Module admins of tasks / dovrut / officers who are not platform admins still cannot open the users screen (it requires a platform admin); their "ניהול" tab says so.
- Role names per module (glossary) are unchanged.
