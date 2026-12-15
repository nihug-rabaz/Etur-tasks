# Design system — Etur (Dec 2026)

One visual language for the whole system. The officers module (קצינים, `src/modules/agam`) is the first
adopter; other modules follow the order in `docs/design-audit.md` §6.3.

| Layer | Where | What |
|---|---|---|
| Tokens | `src/styles/design-system.css` (imported by `globals.css`) | status tones, hairlines, radius, shadows, `text-2xs`, small `ds-*` utilities |
| Components | `src/components/ds/` (import from `@/components/ds`) | the shared building blocks below |
| Agam aliases | `src/modules/agam/lib/ui.ts`, `components/case-file-kit.tsx` | old class names, now pointing at the tokens |

Everything is **additive**: utilities have new names (`bg-tone-success-soft`, `rounded-card`, `shadow-card`,
`text-2xs`…), so screens that do not use them look exactly as before.

## Tokens

| Group | Utilities | Rule |
|---|---|---|
| Status tones | `bg-tone-{t}`, `bg-tone-{t}-soft`, `text-tone-{t}-ink` for `success · warning · danger · info · neutral · accent · highlight` | Color = meaning. עבר/ממליץ = success, ממתין/בהסתייגות = warning, לא עבר/לא ממליץ/מחיקה = danger. Ink and soft adapt to dark mode by themselves — no `dark:` needed. |
| Radius | `rounded-chip` 0.5rem · `rounded-control` 0.75rem · `rounded-card` 1rem · `rounded-panel` 1.5rem · `rounded-full` | chips / buttons + fields / cards / large floating panels / pills + avatars |
| Shadow | `shadow-card` · `shadow-raised` · `shadow-pop` · `shadow-inset` | resting card / hover + floating / modal / tracks |
| Hairlines | `ds-divider-t`, `ds-divider-b`, `ds-rows` (between children), `ds-field` | borders are transparent app-wide, so lines are box-shadows |
| Type | `text-2xs` (11px) … `text-4xl` | all follow the user's font-size setting. Never `text-[11px]`. Page title `text-2xl sm:text-3xl font-extrabold`; section title `text-base font-extrabold`. |
| Spacing | Tailwind 4px grid | page gutter `px-3 sm:px-4 lg:px-6`, card padding `p-4 sm:p-5`, gap between blocks `gap-4 sm:gap-5` (`<PageShell>` does this) |
| Focus | `ds-focus` | visible keyboard ring on every control |

## Components (`@/components/ds`)

| Component | Use for |
|---|---|
| `Button`, `ButtonLink`, `buttonClass()` | variants `primary · secondary · soft · ghost · danger · danger-soft`, sizes `sm · md · icon-sm · icon-md` |
| `Badge`, `Count` | status chips (tone + word), counters |
| `Card`, `SectionHeader`, `KeyValueList` / `KeyValue` | every block; header with icon, title, meta, actions, optional collapse; paper-file label/value rows |
| `Tabs` | the one tab look: `pill` (switch views) or `underline` (filters); links or buttons; ARIA roles |
| `PageHeader`, `PageShell` | back link, kicker, title, subtitle, media, actions; page gutters |
| `EmptyState`, `LoadingState`, `SkeletonRows`, `ErrorState` | nothing to show / loading / failure — same words everywhere |
| `Field`, `Input`, `Textarea`, `Select`, `SearchField`, `inputClass` | forms |
| `Table`, `THead`, `TH`, `TR`, `TD` | data tables (scroll inside the card on small screens) |
| `Stat`, `StatLine`, `Avatar` | KPIs, side-column stats, initials |
| `Drawer`, `Modal` | overlays (Drawer adds Escape-to-close and a footer slot over `components/ui/drawer`) |

## Rules

1. New screens use components; class strings only where a component does not fit.
2. No Tailwind palette colors (`emerald-…`, `rose-…`) for status — use a tone.
3. No hard-coded dark colors (`dark:bg-[#181a22]`) — surfaces and tones already switch.
4. Hebrew, RTL, mobile-first: use logical sides (`ps-`, `pe-`, `start-`, `end-`), never `left/right`.
5. Words come from the glossary in `docs/system-map.md` §4.

## Design directions (officers, for the commander's choice)

`src/modules/agam/theme/` holds four switchable directions on top of the same tokens and components:
א "רשמי ושקט" (paper, navy, gold, Frank Ruhl Libre titles), ב "מודרני ובטוח" (matured violet, bold
hierarchy, soft elevation), ג "חמ״ל" (sand/olive/gold, IBM Plex Sans Hebrew, compact, solid status chips),
ד "כמו המשימות" (the tasks module look: white rounded panels, filled tab pills, solid glowing status chips).
`<AgamThemeRoot preview>` and `<AgamThemeScript>` are mounted in `src/app/(app)/agam/layout.tsx`. The layout turns them on
only when `VERCEL_ENV === "preview"` or `NODE_ENV === "development"`; production renders neither and keeps the base look.
When on, a floating switcher (לפני | א | ב | ג, collapsible) sets `<html data-agam-theme>` while an officers screen is
open; the choice persists in localStorage, `?agam-theme=a|b|c|base` overrides it, and the inline script applies it
before first paint.
Themes retune tokens and the `ds-*` hook classes only; fonts are self-hosted (OFL, licenses beside them).
Once a direction is chosen, its values move into `design-system.css` and the switch is removed.
