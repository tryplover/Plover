# Componentize and organize the UI

Goal: every repeated piece of UI is one component, and `extension/src/ui/` is
grouped by purpose. **Behaviour and pixels do not change**: same DOM roles,
labels, class names, ids, focus order and keyboard handling. The e2e suite and
a screenshot comparison prove it.

## Folders (`extension/src/ui/`)

| Folder | Holds |
|---|---|
| `buttons/` | `Button` (variants), `IconButton`, `RoundButton` |
| `tabs/` | `TabList` (roles, roving tabindex, arrow/Home/End keys), `FolderTabs` (the folder-tab header look), `tab-keys.ts` |
| `cards/` | `Card` (+ optional title), `EmptyState`, `Toast` |
| `controls/` | `Segmented`, `ToggleRow` |
| `visuals/` | `Buddy`, `Room` (floor), `TimerRing`, `Progress`, `Icon`, `bird/` |
| `panel/` | `Panel`, `PanelNowView`, `PanelTasksView`, `PanelFocusSwitch`, `NavBar`, `panel-layout`, `usePanelAnnouncer`, `usePanelToast` |
| `tasks/` | `ActiveSteps`, `TaskBreakdown`, `DraftStepsForm`, `SavedTasks`, `CheckIn`, `ExtendOffer`, `useDraftSteps`, `useTaskStart` |
| `timer/` | `TimerControls`, `StopwatchControls` |
| `blocking/` | `BlockList`, `BlockingView`, `AllSitesBanner`, `SiteAccess` |
| `calendar/` | `CalendarNext` |
| `signin/` | `SignIn`, `SignInForms`, `sign-in-result`, `SignIn.css` |
| `plan/` | `UpgradeNote` |
| `hooks/` | shared hooks (unchanged) |

`tokens.css`, `base.css`, `theme.ts` and `assets/` stay at `ui/`.

## Phase A: move files (done by the orchestrator, scripted)

`git mv` each file, then rewrite every import (`@/ui/components/X`, relative
`./X`, tests under `extension/tests/ui`). Check: typecheck, lint, unit tests.

## Phase B: primitives + `ui/**` (one subagent)

1. `buttons/Button.tsx`: `variant: "secondary" | "brand" | "compact" |
   "danger" | "text" | "add"` maps to the existing `plover-btn-*` class;
   `type` defaults to `"button"`; extra `className` is appended; all other
   button props and `ref` pass through. `IconButton` (`plover-btn-icon`, a
   required `label` becomes `aria-label`), `RoundButton` (`plover-btn-round`).
2. `tabs/TabList.tsx`: generic over the value type; props `items`
   (`{value,label}`), `value`, `onChange`, `label` (aria-label),
   `idFor(value)`, optional `panelId` (aria-controls), `className`,
   `tabClassName`. Owns roles, `aria-selected`, roving `tabIndex`, and
   `tabKeyTarget` keys with focus moving to the new tab.
   `tabs/FolderTabs.tsx` = `TabList` with `plover-tabs` / `plover-tab`.
3. `cards/Card.tsx`: renders `div.plover-card` (+ `className`), optional
   `title` as `h2.plover-card-title`, passes other div props.
4. Replace every raw `<button className="plover-btn-…">`, every hand-rolled
   tablist and every plain `div.plover-card` in `ui/**` with these.
   `NavBar` view tabs → `FolderTabs`; SignIn switch → `TabList` with
   `signin-switch` / `signin-tab`.

## Phase C: entrypoints (three subagents in parallel, after B)

- `entrypoints/options/**`
- `entrypoints/task-history/**` (history tabs → `FolderTabs`)
- `entrypoints/{welcome,blocked,content,popup,panel}/**`

Same replacements. Page-specific one-offs (mini-player buttons, stepper
buttons) stay as they are unless used twice.

## Rules for every phase

- Read `docs/code-style.md` and `docs/engineering-principles.md`.
- Keep every class name, id, role, aria attribute and text identical: e2e
  tests and CSS select on them.
- No CSS changes.
- Check: `pnpm typecheck && pnpm lint && pnpm test`,
  `node scripts/check-code-rules.mjs`, then `pnpm build` and
  `npx playwright test` in `extension/` (70 pass).
- Do not commit; the orchestrator reviews and commits.

## Proof

Before phase A, the orchestrator saves `extension/tests/e2e/.screens`. After
phase C, it runs e2e again and compares every screenshot; any difference
other than a live clock is a regression.
