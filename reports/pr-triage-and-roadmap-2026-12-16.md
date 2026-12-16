# PR triage, bird freeze fix and roadmap · 16 December 2026

Summary of one working session: a review of all 26 open pull requests, the merges and
closes that followed, an investigation of Chrome freezing when the bird first draws, the
fix for it (PR #750), and the roadmap for the drafts that remain.

## 1. PR triage

At the start there were 26 open PRs. Each one was checked through the GitHub API (body,
files, CI results, merge state), then tested with a three-way merge against main at
`f1cd871`. All 19 PRs not in a stack merged with no conflict.

Result of the triage:

| Decision | PRs |
| --- | --- |
| Merge | 14 (13 merged, see §2; #745 closed instead at the owner's request) |
| Close | #744, #737, #735 |
| Draft work, 3 tracks | #726, #727, #731, #746, #739, #740, #741, #742, #743 |

### Finding: #746 has the wrong base

#746 (popup refinements and Insights) targets `main`, but its branch contains the whole
paywall stack (#726 → #727 → #731). A merge of #746 would also merge the paywall without
its own review. Its own change is 23 files, +1,166 / −151. Change its base to
`claude/paywall-3-ui`.

### Conflicts between the draft tracks

- #731 × #746: clean.
- #731 × #743 and #743 × #746: conflict in `extension/src/entrypoints/options/main.tsx`.
- #737 × #743: conflict in 9 files (two stopwatch implementations).

## 2. What was merged and closed

Before the merge, the 12 code and doc PRs were merged together in a scratch branch on main:
typecheck, lint, 639 unit tests, the build, and 22 affected Playwright tests passed. The
Playwright failures recorded on #678 and #689 (13 Dec) were in tests those PRs do not touch,
and those tests passed on the combined build.

Squash-merged into main, one at a time:

| PR | Change |
| --- | --- |
| #664 | Timer: no check-in notification when no check-in is pending |
| #678 | Timer: settle an overdue block before Pause, so the Pomodoro still counts |
| #706 | Timer: reset event listeners when handlers register again; fix a flaky state-port test |
| #733 | Blocklist: inputs such as `constructor` or `__proto__` work correctly |
| #734 | Blocklist: match a host with a trailing dot (`example.com.`) |
| #689 | Panel: Escape gives focus back to the player button |
| #703 | Sign-in: accessible names on the email and password fields |
| #704 | Toggles use `role="switch"` |
| #702 | DESIGN.md: the Google token is in `storage.session`, not `storage.local` |
| #736 | CI: Playwright failures show as PR annotations; screenshots upload again |
| #645 | Skills: footguns from the redesign merge round |
| #732 | New Plover face icon for the toolbar and store |
| #624 | Report: competitor engagement brief |

After the merges, main passed typecheck, lint and 639 unit tests.

Closed:

- **#744, #745** (Dependabot): Playwright 1.65.1 → 1.66.0, Prettier, typescript-eslint,
  eslint-config-prettier, `@types/chrome`, lint-staged. These are test and lint tools only;
  nothing in the installed extension changes, so the update is not needed for a release.
  Dependabot opens a new PR for newer versions. To get these now, reopen #745 or comment
  `@dependabot recreate` on it.

Still to close: **#737** (replaced by #739; its own description says so) and **#735** (the
12 Dec review; most PRs in its table are now merged, and its open items are in §5 "Later").

## 3. Chrome freezes when the bird first draws

### Report

A store user (v0.3.1) opened Plover for the first time with the bird on screen, and all of
Chrome stopped working for a few seconds. No tabs were open.

### Cause (probable)

The bird is not an image. It is a ray-marched shader (`src/ui/bird/shader.ts`). Per pixel,
per frame: one main ray of up to 150 steps, four outline rays of up to 56 steps, plus normal
and shadow samples, which is about 380 shape evaluations, at 30 fps. Chrome draws every tab,
the popup and its own window in one GPU process, so a slow shader compile or a slow frame
stalls all of Chrome.

Measured in headless Chromium with software graphics (SwiftShader):

| Bird | Canvas pixels | Time per frame | Budget at 30 fps |
| --- | --- | --- | --- |
| Mini player on web pages | 96 × 125 | 17 ms | 33 ms |
| Popup / welcome page | 225 × 293 | 78 ms | 33 ms |

On Windows, Chrome also translates the shader for Direct3D before the first draw. A shader
with long loops can take seconds to compile, and Chrome caches the result on disk. That
matches a freeze on the first open only. This could not be measured here (no Windows, no
real GPU).

Also checked and ruled out as the main cause: 40 open tabs with the extension (no crash, no
WebGL warnings), the in-page panel iframe (it loads only when opened), the blocking
redirect of open tabs, and the storage listeners (no write loop).

### Fix 1: PR #750 (open)

- WebGL is requested with `failIfMajorPerformanceCaveat`. No context, a failed compile or
  a lost context shows a still image (`public/bird-still.png`,
  `public/bird-face-still.png`, rendered from the current shader).
- The mini player on web pages draws one still frame and redraws only on a mood change or
  a click. No tab runs a 30 fps loop. The popup, welcome and blocked pages still animate.
- A stopped bird frees its context (`WEBGL_lose_context`).
- March steps 150 → 96, outline 56 → 40. Measured change: 0.11% of pixels (full bird),
  0.07% (face). Not visible.
- `bird-face-still.png` is web-accessible with `blocked.html`, so the fallback loads in
  web pages.
- Checks: typecheck, lint, 639 unit tests, build, and all 57 Playwright tests passed
  locally, including the new `tests/e2e/bird-fallback.spec.ts`.

Not verified: headless Chromium uses SwiftShader as its main backend, which does not trip
`failIfMajorPerformanceCaveat`; only Chrome's software fallback for a blocklisted GPU does.
Check on a real machine after the release.

### Fix 2 (later, if a freeze remains)

Render the bird frames from the shader at build time and ship them as a small image sheet
per mood, so no shader runs in the browser. The cost: the bird can show only the saved
frames. A mood change jumps between loops unless transition frames are also saved; a click
plays one saved squash; any change to the bird needs a new export. This needs the bird
designer's agreement.

## 4. Decisions for the owner

1. **One release or two?** Recommendation: a patch release (v0.3.2) with the 13 merged
   fixes and #750 now, then the Pro release. The fixes do not depend on the drafts.
2. **Free trial.** The chosen plan is 7 days of Pro after sign-up with no card. The paywall
   stack has no trial code. Decide where the trial is set: in the website and the Stripe
   webhook that write `profiles.plan`, or in the extension.
3. **Presets: Pro or free?** Custom work lengths are Pro; named presets (#741) are custom
   lengths with a name, so Pro is consistent. Confirm.
4. **Split #746?** The popup refinements (Start label, Resume, dividers, thin scrollbar)
   help free users and do not need the paywall. Recommendation: move them to their own PR
   on main and keep Insights on the paywall stack.
5. **Store icon.** The face icon (#732) is merged for the toolbar. The store listing icon
   changes only when `docs/launch/store-assets/store-icon-128.png` is uploaded by hand in
   the Web Store dashboard.

## 5. Roadmap

```
main ──●──────────────────────────────── 13 PRs merged, #750 open
       │
       ├─ Track A: #726 plan → #727 enforce → #731 upsell UI → #746 popup + Insights
       │                                     (#746 targets main today: retarget to #731)
       │
       └─ Track B: #739 stopwatch → #740 task time → #741 presets → #742 CI preview → #743 design pass
                   (no Pro check yet; hidden behind WXT_PRO_PREVIEW)
                   #743 and #746 conflict in options/main.tsx
```

**Step 0 (16 Dec)**
- Done: merged 13 PRs; closed #744 and #745.
- To do: change the base of #746 to `claude/paywall-3-ui`.
- To do: close #737 and #735.

**Patch release (v0.3.2)**
- Merge #750 when CI is green.
- Tag v0.3.2 with the 13 fixes and #750.
- Check on a real machine that Chrome no longer freezes the first time the bird draws.
- If a freeze remains: Fix 2 (§3).

**Track A: paywall (#726 → #727 → #731)**
- Rebase on main and land in order.
- Run the manual checklist in `docs/plans/paywall.md` (on the branch): paid profile row,
  offline grace, account switch, downgrade with more than 3 sites, upgrade while the popup
  is open.
- Outside this repo: the Stripe webhook in the website must write `profiles.plan`, and the
  pricing page must show $1.99 a month and $14.99 a year.
- Add the 7-day trial (decision 2).

**Track C: popup and Insights (#746)**
- Split the popup refinements into a PR on main (decision 4).
- Keep Insights on Track A: free sees 7 days, Pro sees all history (the 7-day limit is
  already in the branch).
- Fix the `options/main.tsx` conflict with #743.

**Track B: stopwatch, task time, presets (#739 → #743)**
- Add a Pro check in the worker after Track A lands.
- Decide if presets are Pro (decision 3).
- Update the standard-build test in #742 for the "Just start" button renamed in #746.
- Remove the preview flag from the store build once gated.

**Release gate (before the Pro push)**
- Full CI and all Playwright tests on the combined branch.
- Manual Chrome check of the popup, Settings and History in light and dark themes.
- A real Google sign-in and Calendar consent check with the production OAuth client.

**Later (not needed for the push)**
- From #735: split `Panel.tsx` by view; consolidate `base.css` and `Panel.css`; separate
  timer transitions from alarm and storage effects.
- DESIGN §9 items with no PR yet: wrap-up, Just 5 min buttons, next step after a break,
  Start again, weekly recap, weekly goal, Drive backup.
