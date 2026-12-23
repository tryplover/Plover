---
name: verify
description: Prove a Plover change works in the real built extension, headless, with evidence. Use after changing anything a user can see or do (popup, panel, buddy, Settings, History, blocked page, timer, blocking, focus), before reporting it done or opening a PR.
---

# Verify a change in the real extension

Works from a fresh clone with no screen, no secrets and no network. Sign-in is faked and data is seeded.

## Build and run

`bash scripts/check.sh` installs what is missing. Then, from the repo root:

```bash
pnpm build
```

Rebuild after every source change: the tests load `extension/.output/chrome-mv3`, not the source.

In a Claude cloud session, point Playwright at the installed browser. Elsewhere, run
`pnpm --filter ./extension exec playwright install chromium` once instead.

```bash
export PW_CHROMIUM_PATH=/opt/pw-browsers/chromium
```

Run the specs for what you changed (`extension/tests/e2e/`):

```bash
cd extension && npx playwright test popup-flow blocked --trace off --reporter=list
```

## What counts as proof

1. **Exercise the changed behaviour** the way a user would. If no spec covers it, add one with the `signIn`, `seed` and
   `testPage` fixtures from `fixtures.ts`; keep it if it guards real behaviour, delete it if it was only a probe.
2. **Try something that should fail or stay the same**: Free limits, signed out, an empty list, focus off.
3. **Look at it.** For a visible change, call `shot(page, "name")` and open the PNG from
   `extension/tests/e2e/.screens/`. Check light and dark, and the popup at its 600 px height cap. Assertions don't see
   overlaps or clipped text.
4. **Run the whole suite once** at the end, in three shards that share nothing (about 90 s instead of 4 min):

```bash
cd extension && for i in 1 2 3; do npx playwright test --trace off --reporter=list --shard=$i/3 --output=test-results/$i > /tmp/e2e-$i.log 2>&1 & done; wait; tail -n 4 /tmp/e2e-?.log
```

Report the commands, the pass counts and the screenshots.

## Limits

- The bird uses its still-image fallback here, because the fixtures turn the GPU off. WebGL drawing needs a real
  browser: say it was not checked.
- Real Google sign-in, Calendar consent and payments can't run here.
- A test that fails only under load may be a known flake (ROADMAP §6). Rerun that one alone before you call it a flake.
