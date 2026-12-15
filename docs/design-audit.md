# Design audit — Etur-tasks (Dec 2026)

Read-only audit of how the UI is styled today, as input for one shared design language
(agam / קצינים first, then the other modules). Counts come from grep over `src/` (`.ts`/`.tsx`, API routes excluded).
"Platform" means the tasks platform: `src/components/**` plus the non-module routes in `src/app/(app)`.

## 1. Design tokens

### 1.1 Defined tokens (`src/app/globals.css`, Tailwind 4 `@theme inline`, no `tailwind.config`)

| Group | Tokens (light → dark) | Tailwind utility |
|---|---|---|
| Surfaces | `--background` #f4f5f7→#0f1117, `--surface-1` #fff→#181a22, `--surface-2` #f0f1f4→#20232d, `--surface-glass` | `bg-background`, `bg-surface-1/2` |
| Text | `--text-primary` #16181d, `--text-secondary` #565a66, `--text-muted` #8b909c | `text-text-primary/secondary/muted` |
| Borders | `--border-weak` **transparent**, `--border-strong` rgba(22,24,29,.06) | `border-border-weak/strong` |
| Accent | `--accent-primary` = `--accent-purple` #8b5cf6, `--accent-secondary` = `--accent-orange` #fb923c, `--accent-cyan` #22b8cf | `bg-accent-primary` … |
| Status | `--success` #16a34a, `--warning` #f59e0b, `--danger` #ef4444 | **not mapped in `@theme`** (only usable as `var()`/`bg-danger` via arbitrary) |
| Shadows | `--shadow-soft`, `--shadow-glow` | `shadow-[var(--shadow-soft)]` only |
| Type scale | `--text-xs … --text-4xl` = px × `--app-font-scale` (user font-size setting) | `text-xs` … `text-4xl` |
| Fonts | `--font-sans`/`--font-heading` = Heebo, `--font-mono` = Geist Mono | `font-sans`, `font-mono` |
| Radius | **none defined** — Tailwind defaults only | — |
| Agam scope | `.agam-scope` re-maps `--accent-secondary/orange` to `--agam-orange` (#fb923c) + `--agam-orange-soft(-strong)` | — |

### 1.2 Global CSS "component classes" (de-facto tokens)

| Class | What | Used by |
|---|---|---|
| `* { border-color: transparent !important }` | **Global kill-switch for all borders** | everyone — every `border-*` utility is a no-op |
| `.ui-card` / `.ui-field` / `.ui-drawer` / `.ui-modal` / `.ui-divider(-top)` / `.ui-list-row` | Hairlines via box-shadow (hard-coded `#e2e5ea`, `#cfd3db`) | agam 28×, platform ui/*, malshabim 2 |
| `.dashboard-glass(-panel/-board)` | Glass panel of the tasks board | dovrut 21, platform 11, malshabim 2, agam 1 |
| `.surface-card`, `.glass-panel`, `.glow-ring` | Older surface variants | platform only (4/0/0) |
| `.hud-*` (modal, badge, capsule, save-btn…) | Task-details "HUD" look | platform 32 |
| `.topbar`, `.side-panel` | App header / side menu (dark bg hard-coded #14161d) | app-shell, side-menu |
| `.agam-*` (timeline, float-nav, id-card, notepad, date-picker) | Agam bespoke widgets (~600 lines CSS) | agam |
| `.intro-*`, `.platform-portal*`, `.briefing-print*`, `.daily-plan-*` | Splash, portal, dovrut print sheet, planner | single feature each |

`globals.css` is 2,863 lines; roughly 75% is feature-specific BEM CSS, not tokens.

### 1.3 Token bypasses per module

| Area | TS/TSX files | LOC | Tailwind palette colors (`text-rose-600`…) | Arbitrary colors `bg-[#..]` | Hex literals | Arbitrary shadows | `rounded-[..]` | `text-[Npx/rem]` | `dark:` |
|---|---|---|---|---|---|---|---|---|---|
| Platform | 94 | 20.7k | **909** | 164 | 216 | 70 | 1 | 133 | 397 |
| Agam | 139 | 31.4k | **485** | 16 | 23 | 80 | 6 | **259** | 205 |
| Dovrut | 83 | 9.2k | 117 | 0 | 0 | 30 | 0 | 56 | 26 |
| Malshabim | 50 | 9.1k | 112 | 2 | 35 | 2 | 1 | 20 | 12 |
| Nagadim | 19 | 2.1k | 9 | 0 | 0 | 1 | 0 | 1 | 0 |

Notes:
- Palette colors are mostly **status semantics** (emerald/rose/amber/sky/slate/violet), used instead of `--success/--danger/--warning`. Agam: emerald 147, rose 121, amber 93.
- `text-[11px]`/`text-[10px]` etc. (agam 138× `text-[11px]`) **ignore the user font-scale setting**, unlike `text-xs`.
- Hex hot-spots: `src/components/admin/users-management-panel.tsx` (68 — a Monday.com palette `#323338/#676879/#0073ea`), `dev-feedback/screenshot-whiteboard.tsx` (22), malshabim `statistics-page.tsx` / `statistics-pdf-report.tsx` (34, partly justified for PDF).
- Radius mix: agam leans `rounded-full/lg/2xl/xl`, dovrut `rounded-xl` (104), malshabim `full/xl/2xl`, case-file-kit `rounded-3xl`. No shared scale.
- 304 `border*` utilities across modules are dead code because of the global transparent border rule.

## 2. Shared UI primitives that exist

| Primitive | Path | What | Importing files by area |
|---|---|---|---|
| `Modal` | `src/components/ui/modal.tsx` | Portal + framer-motion, md/lg sizes, title/subtitle/icon/footer, Esc | agam 10, platform 1 |
| `Drawer` | `src/components/ui/drawer.tsx` | Right-side sheet, title/subtitle/customHeader (**no Esc handler**) | agam 5, platform 4, dovrut 3 |
| `Stack` | `src/components/ui/stack.tsx` | Draggable card stack | platform 1 |
| `TruncatedText` | `src/components/ui/truncated-text.tsx` | Text + portal tooltip | platform 2 |
| `AssigneeSelect` / `UserAvatarMark` | `src/components/ui/assignee-select.tsx` | User picker + avatar | platform 7 |
| `SubtopicMultiSelect` | `src/components/ui/subtopic-multi-select.tsx` | Tasks-specific multi select | platform 2 |
| `FontScaleRoot` | `src/components/ui/font-scale-root.tsx` | Applies user font-scale | root layout |
| agam class helpers | `src/modules/agam/lib/ui.ts` | panel/card/recordCard/field/primary/secondary/chip/iconChip/danger/quietTab/pageShell/divider | agam 38 files (primary 89×, secondary 106×) |
| malshabim class helpers | `src/modules/malshabim/lib/ui.ts` | + select/search/chips/emptyState/table head+row/page title | malshabim 14 |
| dovrut class helpers | `src/modules/dovrut/lib/ui.ts` | + soft button, pills, link, emptyState | **dovrut 3 only** (rest inline) |
| nagadim class helpers | `src/modules/nagadim/lib/ui.ts` | panel/shell/field/primary/secondary | nagadim 4 |
| case-file-kit | `src/modules/agam/components/case-file-kit.tsx` | `caseCardClass`, `CaseSectionHead` (tone + collapsible), `CaseRow(s)`, `HeroAction`, `CasePillTabs`, `SideStat` | agam 8 |
| `ThemeToggle` | `src/components/theme-toggle.tsx` | Light/dark switch | app-shell, evaluator-shell |
| `StatCard`, `StatusColumn` | `src/components/dashboard/` | Old dashboard KPI | **0 imports (dead)** |
| `lucide-react` icons | — | Single icon set | everywhere (agam 50, platform 55) |
| `sonner` toasts | root layout `<Toaster richColors>` | Single toast system | agam 32, platform 14, malshabim 8, nagadim 3 |

No headless/UI library (no Radix/Headless UI); `framer-motion` used by platform (20) and agam (3).

## 3. Duplicated / divergent components

| Concept | Variants (path) | How they differ |
|---|---|---|
| Primary button | agam `lib/ui.ts` | `rounded-xl` + colored drop shadow |
| | malshabim / nagadim / dovrut `lib/ui.ts` | Same size, no shadow (identical strings, 4 copies) |
| | inline: dovrut 15, platform 9, agam 4, malshabim 3 | Ad-hoc paddings/radii; dovrut mostly ignores its own helper |
| | `.hud-save-btn`, `.intro-entry-button` (globals.css) | CSS-class buttons, gradient |
| Secondary button | agam/malshabim: `ui-card bg-surface-1`; dovrut/nagadim: `bg-surface-2` (no hairline) | Hairline vs flat fill; nagadim hover goes *lighter* |
| Field / input | agam `ui-field rounded-2xl bg-surface-1` (inset hairline + focus ring) | Clearest on grey cards |
| | dovrut/malshabim/nagadim `rounded-xl bg-surface-2` + `focus:ring` | Flat grey, no hairline |
| Card / panel | `dashboard-glass rounded-3xl` (all 4 helper files) | Shared — the one consistent piece |
| | agam `cardClass` (2xl, surface-2, ui-card), `recordCardClass` (xl, surface-1) | Hairline cards |
| | case-file-kit `caseCardClass` (3xl, custom shadow, hard-coded `dark:bg-[#181a22]`) | Third agam card style |
| | dovrut `cardClass` (surface-2/60 + shadow-sm), `listCardClass` (shadow-soft, hover lift) | Shadow, no hairline |
| | malshabim `cardClass` (`ui-card rounded-3xl bg-surface-2`) | 3xl hairline |
| | platform `.surface-card`, `.hud-glass-card`, `.stack-card` | CSS-class cards |
| Modal | `ui/modal.tsx` | Canonical |
| | `task-details-modal.tsx`, `upcoming/schedule-details-modal.tsx` (`.hud-modal`) | Own portal + HUD styling |
| | malshabim `interview-page.tsx` (5 overlays), `candidate-file-page.tsx` (2), `waitlist-page.tsx`, `waitlist-reminder.tsx`; dovrut `concept-details-page.tsx` (2); `notifications/admin-message-composer.tsx`; `dev-feedback/*` | Hand-rolled `fixed inset-0` overlays, no shared Esc/scroll-lock |
| Drawer | `ui/drawer.tsx` (shared) vs `side-menu.tsx`, `daily-planner-panel.tsx` | Side menu/planner have their own sheets |
| Tables | `tasks/tasks-table.tsx`, `admin/users-management-panel.tsx` (Monday palette), agam `candidate-roster-table.tsx`, `test-results-cards.tsx`, malshabim `board-page.tsx`/`home-page.tsx` (`tableHeadClass`), nagadim `active-page.tsx`; agam `candidates-table.tsx` is actually a card grid | 7 `<table>` styles; only malshabim has head/row helpers |
| Tabs / segmented | agam `quietTab*` (underline), `CasePillTabs` (pill, inset track), dovrut pills (`pillActive/Idle`, full), dovrut section-nav (xl buttons), malshabim `chipActive/Idle` (xl), `domain-topic-tabs.tsx` (role=tab), `main-tabs-shell` `.dashboard-tabs-bar`, app-shell header tabs (rounded-full in surface-2 track) | 8 tab looks; only `domain-topic-tabs` has ARIA tab roles |
| Empty state | dovrut `emptyStateClass` (2xl solid), malshabim `emptyStateClass` (3xl dashed — **dashed border invisible**), agam `EmptyState` (candidate-feedback), `EmptyStage` (cycle-stage-panel), `EmptyHint` (candidate-me) | 5 variants, none shared |
| Loading | Text "טוען…" (agam 26, platform 13, dovrut 5, nagadim 3) vs `Loader2 animate-spin` (platform 82, agam 74, malshabim 40), `.hud-loader` | No skeletons; mixed text/spinner |
| Stat / KPI | agam `SideStat`, malshabim `StatCard` (board-page) and `KpiCard` (statistics-page), unused `components/dashboard/stat-card.tsx` | 4 implementations |
| Status badge | agam `StatusPill`, `StatusBadge`, `StatusNotice` (×2 login pages), `.hud-badge--*`, `.agam-id-card__status`, malshabim `Chip` | Each maps status→palette colors itself |
| Page header (h1) | 20 distinct h1 class strings: `text-xl font-bold` (15), `text-2xl font-black … sm:text-4xl`, `text-[1.6rem] font-extrabold`, `text-[#323338]`…; malshabim has `pageTitleClass` | Weight ranges bold→black, size xl→4xl |
| Shells / chrome | `app-shell.tsx` (`AppShell` + inline `CandidateShell`), agam `evaluator-shell.tsx`, agam `public-chrome.tsx`, `main-tabs-shell.tsx` | 3 different headers: topbar+breadcrumbs / sticky blurred 14-h bar with kicker / logo + kicker, no bar |
| Module nav | agam `section-nav.tsx` (floating side rail desktop, bottom bar mobile), dovrut `section-nav.tsx` (sticky top tabs, 3-col grid on mobile, hover previews), malshabim home action cards, nagadim dashboard link cards | 4 navigation paradigms |

## 4. Layout and navigation per module

| Module | Shell | Header | Navigation | Mobile vs desktop |
|---|---|---|---|---|
| Platform / tasks | `AppShell` (`src/app/(app)/layout.tsx`) | `.topbar`: side-menu trigger, pill tabs (sm+), breadcrumb pills, theme/inbox/notifications/feedback icons | `SideMenu` drawer + `MainTabsShell` board tabs; create-task FAB | Pill tabs hidden <sm; breadcrumbs horizontally scroll |
| Agam (staff) | AppShell + `(app)/agam/layout.tsx` wraps `.agam-scope` | Platform topbar (no module header) | `AgamSectionNav`: floating glass rail at `start` (`md:`), page padded `md:ps-[4.75rem]` | Bottom tab bar `<md`, `pb-24` page padding; 10px/9px labels |
| Agam evaluator | `EvaluatorShell` (replaces AppShell) | Sticky blurred bar: logo, "פורטל מעריכים" kicker, user chip, theme, logout | None (single flow) | `max-w-5xl`; user chip hidden <sm |
| Agam candidate | `CandidateShell` inside app-shell.tsx | Sticky bar, kicker "קצינים", logout | None | `max-w-lg` mobile-first column on all sizes |
| Agam public (apply/upload/login) | `AgamPublicChrome` | Logo + kicker, no bar | None | `max-w-5xl` centered |
| Dovrut | AppShell + `(app)/dovrut/layout.tsx` with `DashboardAmbientBackground theme="dovrut"` | Platform topbar | `DovrutSectionNav` sticky top tabs + hover previews; `DovrutCreateFabStack` | 3-col grid of short labels <sm; forces 16px inputs (iOS zoom) |
| Malshabim | AppShell; layout only adds `WaitlistReminder` | Platform topbar + `pageTitleClass` | Home page action cards / "blue tiles"; no persistent nav | Content `max-w-screen-2xl`, responsive padding |
| Nagadim | AppShell, no layout | Platform topbar | Dashboard link cards to active/positions/gaps | No dark-mode classes at all |

Page width also diverges: agam full-width (`pageShellClass` px-2…4), malshabim/nagadim `max-w-screen-2xl`, dovrut nav `max-w-6xl`, evaluator `max-w-5xl`.

## 5. Fonts (`src/app/layout.tsx`)

| Font | CSS var | Where used |
|---|---|---|
| Heebo | `--font-heebo` → `--font-sans`, `--font-heading` | Whole app (body, headings, inputs); malshabim PDF report; planner |
| Geist Mono | `--font-geist-mono` → `--font-mono` | `font-mono` 3× (telegram panel) |
| Secular One | `--font-secular` | `intro-splash.tsx`, `daily-planner/daily-plan-sidebar.tsx` only |
| Fredoka | `--font-plan-hand` | `daily-plan-sidebar.tsx` only (Hebrew subset requested, but Fredoka is Latin-only in practice) |

All four load on every route; Secular One + Fredoka serve two client-side features. `<html>` forces `colorScheme: light` and `<Toaster theme="light">` even though `ThemeToggle` enables `.dark`.

## 6. Recommended minimal design system

### 6.1 Tokens (extend the existing `:root`/`.dark` + `@theme inline` — do not rename)

| Token | Proposal |
|---|---|
| Color | Keep surfaces/text/accent as-is. Map status into `@theme`: `--color-success/-warning/-danger/-info` + `*-soft` tints (color-mix 12%) so badges stop using emerald/rose/amber/sky. |
| Hairline | Promote `#e2e5ea` / `#cfd3db` to `--hairline` / `--hairline-field` (+ dark values) and use them in `.ui-*`. |
| Radius | `--radius-sm` 0.5rem (chips), `--radius-md` 0.75rem (buttons, fields = `rounded-xl`), `--radius-lg` 1rem (cards = `rounded-2xl`), `--radius-xl` 1.5rem (panels/modals = `rounded-3xl`), `full` for pills/avatars. |
| Shadow | `--shadow-card` (from `.ui-card`), `--shadow-pop` (modal), `--shadow-soft` (existing); expose as `shadow-card` etc. |
| Type | Add `--text-2xs` (11px × scale) so the 300+ `text-[11px]`/`text-[10px]` become `text-2xs` and respect the font-scale. Page title = `text-2xl font-extrabold tracking-tight`, section = `text-base font-bold`. |
| Fonts | Heebo only for product UI; lazy/scoped load for Secular One + Fredoka. |
| Borders | Keep the global no-border rule for now (it is the current look); document "hairlines = box-shadow" and delete dead `border-*` classes during migration. |

### 6.2 Core components (create in `src/components/ui/`, base on existing code)

| # | Component | Base it on | Why |
|---|---|---|---|
| 1 | `buttonVariants()` + `<Button>` (primary / secondary / soft / danger / ghost / icon, sm/md) | `agam/lib/ui.ts` primary/secondary/chip/iconChip | Most used (195 uses), already hairline + focus-friendly |
| 2 | `<Field>`, `<Input>`, `<Select>`, `<Textarea>` + label/hint/error | agam `fieldClass` + `.ui-field` | Only variant with visible edge + focus ring on grey cards |
| 3 | `<Card>` (`surface` 1/2, `padding`) + `<Panel>` (glass) | agam `cardClass`/`recordCardClass` + shared `dashboard-glass rounded-3xl` | Panel is already common to all modules |
| 4 | `<SectionCard>` with header (icon, tone, action, collapsible) + `<KeyValueRow>` | case-file-kit `CaseSectionHead`/`CaseRow`/`caseCardClass` | Best structured agam piece; swap tone map to status tokens |
| 5 | `<Modal>` | `ui/modal.tsx` | Already shared, has Esc + sizes |
| 6 | `<Drawer>` | `ui/drawer.tsx` (+ add Esc, footer slot) | Already shared by 3 areas |
| 7 | `<Tabs>` (pill + underline variants, ARIA) | `CasePillTabs` + `domain-topic-tabs.tsx` roles | Replaces 8 tab looks |
| 8 | `<Badge>` / `<StatusPill>` (tone = success/warning/danger/info/neutral/accent) | agam `chipClass` sizing + new status tokens | Kills per-file status→color maps |
| 9 | `<DataTable>` (head/row/empty/loading, mobile→cards) | malshabim `tableHeadClass/tableRowClass` + agam `candidate-roster-table.tsx` | Only existing table helpers |
| 10 | `<EmptyState>`, `<LoadingState>` (spinner + skeleton row), `<ErrorState>` | dovrut `emptyStateClass` + `Loader2` pattern | Replaces "טוען…" text and 5 empty variants |
| 11 | `<PageHeader>` (kicker, title, subtitle, actions) | evaluator-shell kicker + malshabim `pageTitleClass` | One h1 instead of 20 |
| 12 | `<ModuleNav>` (rail on md+, bottom bar on mobile) + `<StatCard>` | agam `section-nav.tsx` + `.agam-float-nav*`; malshabim `StatCard` | Agam nav already solves both breakpoints; one paradigm for all modules |

### 6.3 Migration order

1. **Tokens** in `globals.css` (additive: status, radius, shadow, `text-2xs`, hairline vars). Zero visual change.
2. **Primitives** 1–3, 5–6, 8, 10–11 in `src/components/ui/`; re-export the agam class strings from them so `agam/lib/ui.ts` becomes a thin alias.
3. **Agam (flagship):** PageHeader on all staff pages; case-file-kit → SectionCard; status colors → Badge; `text-[11px]` → `text-2xs`; Tabs; DataTable for roster/candidates; unify evaluator/candidate/public shells on one `ModuleChrome` header.
4. **Malshabim** (closest helpers; replace 9 overlays with Modal, home action cards → ModuleNav).
5. **Dovrut** (helpers barely used — highest inline cost; section-nav → ModuleNav).
6. **Nagadim** (small; add dark mode by using primitives).
7. **Platform/tasks** last (largest, HUD styles, Monday-palette admin panel).

## 7. Top 10 quick visual-consistency wins

| # | What | Where | Effort |
|---|---|---|---|
| 1 | Replace `text-[11px]`/`text-[10px]`/`text-[13px]` with token sizes (adds `--text-2xs`) so font-scale works | agam 259, platform 133, dovrut 56, malshabim 20 | S |
| 2 | Single `pageTitle` class for h1 (20 variants → 1) | all `pages/*` | S |
| 3 | Make dovrut use its own `lib/ui.ts` helpers (15 inline primary buttons, inline fields) | `src/modules/dovrut/pages/*`, `components/forms/*` | S |
| 4 | Point all 4 `lib/ui.ts` primary/secondary/field strings at agam's versions (hairline field, same secondary) | `src/modules/{dovrut,malshabim,nagadim}/lib/ui.ts` | S |
| 5 | Map `--success/--warning/--danger` into `@theme` and swap emerald/rose/amber in badges + case-file-kit tones | `globals.css`, `case-file-kit.tsx`, status pills | M |
| 6 | Fix invisible "dashed" empty state (border is transparent) and share one EmptyState | `malshabim/lib/ui.ts`, agam `EmptyState/EmptyStage/EmptyHint` | S |
| 7 | Replace hard-coded dark colors (`dark:bg-[#181a22]`, `#14161d`) with `--surface-1` | `case-file-kit.tsx`, `.topbar`, `.side-panel`, `side-menu.tsx` | S |
| 8 | Add Esc to `Drawer`; move hand-rolled overlays in malshabim interview/candidate-file and dovrut concept-details to `Modal` | `ui/drawer.tsx`, 4 files | M |
| 9 | Re-skin `users-management-panel.tsx` off the Monday palette (68 hex) onto tokens | `src/components/admin/users-management-panel.tsx` | M |
| 10 | Remove dead code: `components/dashboard/stat-card.tsx` + `status-column.tsx` (0 imports), dead `border-*` classes; scope Secular One/Fredoka to planner/splash | `src/components/dashboard/`, `layout.tsx` | S |
