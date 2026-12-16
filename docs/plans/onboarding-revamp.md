# Onboarding revamp

Owner feedback (2026-12-16, on screenshots of the six-step welcome page):
low-value steps ("I'll sit in the corner of your pages"), unclear Calendar
step, sign-up and sign-in look like one recycled form, the bounce between
steps is awkward, and **site blocking is missing from onboarding** (very
important). Related: issue #646 (Otto comparison: pick sites in onboarding,
fewer steps before first value).

## Decisions (owner may override; motion is chosen separately)

| Today (DESIGN §4.12) | New |
| --- | --- |
| 1 Hello | Merged into step 1: the bird waves above the account card |
| 2 Sign in | **1 Account**: Create account and Sign in are clearly different (see below) |
| 3 Meet your buddy (all-sites grant, browser mock) | Removed as a step; the grant moves into step 2 |
| 4 Here's how I'll help | Removed |
| 5 Calendar | Removed from onboarding. The popup's "Connect Google Calendar" hint and Settings → Calendar stay |
| 6 Pin me | **3 Pin me**, unchanged behaviour |
| — | **2 Block distractions** (new) |

Three steps, three progress segments. Back stays. No general Skip
(sign-in is required); step 2 has **Skip for now**.

### Step 1: Account
- Two modes with a segmented switch at the top: **Create account**
  (default on the welcome page) and **Sign in**. Each mode has its own
  heading, one-line copy and main button, so they never look the same:
  - Create account: "Hi, I'm Plover" / "Make a free account so I can keep
    your tasks and settings safe." / main button **Create account**.
  - Sign in: "Welcome back" / "Sign in to pick up where you left off." /
    main button **Sign in**.
- Order inside the card: **Continue with Google** (primary path), a quiet
  "or" divider, email, password, main button. "Sign in on tryplover.com"
  becomes one small text link under the card. Remove the **Hide** toggle
  and the "Have an account? Sign in" button (the switch replaces it).
- After sign-in the step advances by itself as today (600 ms), only when the
  user reached it signed out. If already signed in, show "You're signed in
  as <email>" and **Continue**.
- The popup's sign-in uses the same component; default mode there is
  **Sign in**. Keep the plover-auth rules (one Supabase identity).

### Step 2: Block distractions
- Heading "What pulls you off track?", copy "Pick the sites I should
  block while you focus. You can change them any time."
- A grid of common sites as toggle buttons (`aria-pressed`), reusing
  `suggestedSites` and the blocklist chip styles: YouTube, Reddit, X,
  Instagram, TikTok, Facebook, Netflix, Twitch. Letter tiles or bundled
  generic icons only (no favicon service, §6). Plus an "Add another site"
  input that uses the same normalisation as the Blocking view.
- A counter line: "2 sites added". Sites are written through the existing
  blocklist commands (no new command unless none fits; if one is added,
  update DESIGN §3/§4.6 and the worker tests).
- Site access: the main button reads **Allow and continue** when sites are
  picked and all-sites access is not granted. It requests the same
  optional `<all_urls>` permission as today's step 3 (reuse
  `useSiteAccess`), with today's warning line ("Chrome will ask to let me
  read and change sites. I only use it to block and to sit in the
  corner."). Declining still continues (per-site fallback as today).
- **Skip for now** continues with nothing added.
- Do not cap the count in the UI. Plan limits are enforced by the worker
  once the paywall lands (#727).
- The bird celebrates when the first site is added and when access is
  granted (real successes only).

### Step 3: Pin me
- Unchanged, including **Start my first task**. It does not turn on Focus
  mode automatically.

### Copy fixes
- Remove every line that says Plover breaks work into steps for the user
  ("I'll break it into small steps"); steps are written by hand since
  2026-12-09.

### Motion
- Out of scope for this PR. The owner picks a style from the motion demo;
  a follow-up PR on top of this one replaces the step transition.
  Keep today's transition code working here.

## Files
- `extension/src/entrypoints/welcome/main.tsx`, `steps.tsx`,
  `welcome.css`: new step list (3), remove `HelloStep`, `HowStep`,
  `SiteAccessStep`, `CalendarStep` if unused, add `BlockStep`.
- `extension/src/ui/components/SignIn.tsx` (+ its CSS): the two modes.
- e2e: `tests/e2e/welcome*.spec.ts` and any spec that walks the welcome
  steps or the popup sign-in.
- `docs/DESIGN.md`: rewrite §4.12; §4.9 for the sign-in modes; §5.2 rules
  (below); §11 line dated 2026-12-16; mark issue #646's questions answered.

## §5.2 rules to add (from the owner's feedback)
- **Every onboarding step earns its place**: a step either sets
  something up the user needs or removes a blocker; explanation-only
  screens go.
- **Different actions look different**: two forms with different purposes
  (create account vs sign in) differ in heading, copy and main button,
  not only in one label.

## Verify
- `pnpm typecheck && pnpm lint && pnpm test`, `pnpm build`, welcome and
  popup sign-in e2e specs.
- Screenshots (deviceScaleFactor 2, light and dark) of each step, both
  sign-in modes, and step 2 with 3 sites picked; before/after in the PR.
