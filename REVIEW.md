# Reviewing Plover changes

For the independent reviewer of a diff, human or agent. `docs/DESIGN.md` says how Plover should work; this file says
what counts as a finding.

## Important

Mark a finding **Important** when a user could be hurt by it:

- A web page can read or change something it shouldn't: a new entry in `CONTENT_SCRIPT_COMMANDS`, a new field in the
  state port, a session or Google token reachable from the content script.
- Something leaves the device that shouldn't: task titles, step text, domains or calendar data in a usage event, or a
  request to a host outside DESIGN §6.
- A new or wider permission, host or manifest key that DESIGN §6 doesn't justify.
- Lost or corrupted user data: a storage change that existing installs can't read, or a write outside the command queue.
- Blocking that stays on after focus ends, or doesn't start when it should.
- A timer that depends on the worker staying alive. Chrome stops it at any time; alarms and stored end times survive.
- A paid feature open on Free, or a Free feature taken away.

## Findings

- Name the file and line, and the input or situation that gives the wrong result. Without those it isn't a finding.
- When a bug is one case of a pattern, say so and list the other places, so the whole class gets fixed.
- Skip `pnpm-lock.yaml`, generated files, and anything `scripts/check.sh` already checks.
- Naming and style are nits. Report at most five; uncapped nits turn into endless review rounds.
- On a second pass, review only what changed since the first. One round of fixes is normally enough.

## Look twice at

- Several effects in one command handler (storage, alarms, blocking rules): what is left if Chrome stops the worker
  between them?
- Pages without WebGL and with reduced motion: the bird falls back to a still image.
- Popup height: Chrome caps it at 600 px, so new rows can push the main action out of view.
