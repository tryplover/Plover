# Chrome Web Store listing copy

The text and graphics plan for the Plover store listing. Paste from here into
the [developer dashboard](https://chrome.google.com/webstore/devconsole). The
launch steps are in [chrome-web-store.md](chrome-web-store.md).

## Where each field comes from

| Field | Source | Change needs a new version? |
| --- | --- | --- |
| Title (≤75 characters) | `name` in `extension/manifest.config.ts` | Yes |
| Summary (≤132 characters) | `description` in `extension/manifest.config.ts` | Yes |
| Description, screenshots, promo tile, category | Dashboard → **Store listing** | No |

Every change goes through store review, both a new version and a dashboard edit.
To review them together: save the dashboard edits as a draft (do not submit),
then push the version tag. The store reviews the draft and the package as one
submission. Chrome also shows `name` in the extensions menu; `short_name` and
the toolbar tooltip (`manifest.default_title` in the popup's `index.html`) stay
"Plover".

**Search:** the listing is **Public**, so it shows in store search and the
keywords below apply.

## Title

```text
Plover: Cute Pomodoro Timer, Site Blocker & Focus Buddy
```

55 characters. The first ~35 characters (shown before the search grid cuts the
title) hold the brand and the highest-traffic term.

## Summary

```text
Your cute focus buddy: a little bird that floats on every page with a Pomodoro timer, site blocker and task steps.
```

114 characters.

## Description

Under 5 uses of every keyword, so the store's keyword-spam check has nothing to
flag. Every claim matches `docs/DESIGN.md`; change this text when a feature it
names changes.

```text
Plover is a cute focus buddy that keeps you company while you work in your browser. Tell it what you need to do, write a few small steps, and it runs a Pomodoro timer and blocks the sites that pull you away.

PLOVER IS PRIVATE
• Plover asks for no site access when you install it. You choose where the buddy appears.
• It never reads the page you are on and never logs your browsing history.
• Your to-do list and history stay on your device.
• Free account: sign in with Google or email in seconds.

WHAT YOU GET

✦ Break big tasks into small steps
Type "Write the intro of my history essay," then add the small steps in your own words. Reorder, edit or delete any step, or skip steps and just start.

✦ Pomodoro timer with a gentle check-in
Work for 25 minutes, rest for 5, and take a 15-minute break after every 4 rounds. Easily editable inside of settings. When a session ends, Plover asks which step you finished, and one click ticks it off.

✦ Website blocker for deep work
Add YouTube, Reddit, X, Instagram or anything else to your list. While you work, those sites show a blocked page instead.

✦ Focus mode in one switch
Starting focus mode starts the timer and turns on blocking, making Plover quietly sit at the side of your screen, waiting on you to finish up your tasks.

✦ A study buddy on every page
Plover sits in a corner of the page and holds a clock with your time left. Think of it as a virtual body double: someone to work next to. Drag it to any corner, pick its size, or hide it on any site.

✦ Google Calendar heads-up (optional, read-only)
Connect your calendar to get a warning before a session runs into a meeting, making sure you're always prepared for upcoming events.

✦ History and stats
See your focus time, Pomodoros and finished work by day and week. Export to CSV or JSON.

WHO IT IS FOR
Students, writers, developers and anyone who works alone on long projects: essays, problem sets, theses and side projects. It is made for people who find it hard to start and to stay on one thing, including many people with ADHD. If plain timers and to-do apps feel too cold, Plover gives you a friend to work next to.

WORKS IN
Chrome, Microsoft Edge, Brave, Arc and other Chromium browsers. Press Alt+Shift+O to open it.

Privacy policy: https://tryplover.com/privacy
```

**Category:** Workflow and planning (under the Productivity group). **Language:** English.

## Screenshots (1280×800)

Screenshot 1 shows first; most visitors see only 1 and 2. Headline 56–64 px,
subline 28–32 px, one idea per slide, real UI only.

| # | Headline | Subline | Image | File |
| --- | --- | --- | --- | --- |
| 1 | A cute focus buddy for your browser | Small steps, a Pomodoro timer and site blocking. | The popup during a focus block, with the bird peeking over the timer and the task's steps. | `store-assets/screenshot-1-buddy.png` |
| 2 | Big task? Write small steps. | Add your own steps, tick them off as you go. | The popup's Now view with **Add steps** and **Just start**. | `store-assets/screenshot-2-steps.png` |
| 3 | Distractions? Blocked. | One switch starts the timer and stops the sites you pick. | The blocked page: **Back to work**, **Turn blocking off**, **Open for a few minutes**. | `store-assets/screenshot-3-blocked.png` |
| 4 | See what you got done. | Focus time and finished tasks, kept on your device. | The History page's stats and last seven days. | `store-assets/screenshot-4-history.png` |
| 5 | Private by design | Never reads your pages. No browsing history. Works in Chrome, Edge, Brave and Arc. | The Settings page. | `store-assets/screenshot-5-private.png` |

The store icon is `store-assets/store-icon-128.png`: the face icon as 96 px artwork with 16 px transparent padding, as the store asks. `extension/public/icon/128.png` is the same face filling the full 128 px. `store-assets/logo-1024.png` is the master logo: a flat, front-on Plover face (cream face, tan cap with the hairline traced from the 3D bird, eyes, teardrop beak, cheeks) on a rounded tile with the ink border. `store-assets/source/face-icon/` renders the icons and logo from `settings.json`; `store-assets/source/` holds the scripts for the other store images; rerun them after a UI change.

## Small promo tile (440×280)

The buddy large on the left, "Plover" on the right, and one line under it:
**Your cute focus buddy**. No other text; the tile shows small in search
results. Cream brand background so it stands out on the store's white page.
File: `store-assets/promo-small-440x280.png`. The optional marquee
(1400×560) is `store-assets/promo-marquee-1400x560.png`.

## Keywords

Estimates, not store data. To check a term, type it in the store search box and
look at the suggestions and the user counts of the top results.

| Term | Volume | Competition | Used in |
| --- | --- | --- | --- |
| pomodoro timer | Very high | Very high | Title, summary, description |
| website blocker / block sites | High | Very high | Title, description |
| focus timer / study timer | High | High | Description |
| study buddy | Medium | Low | Description |
| focus buddy / focus companion | Low–medium | Very low | Title, description |
| cute pomodoro / cute timer | Medium | Low | Title, summary |
| body doubling / virtual body double | Medium, growing | Very low | Description |
| pomodoro with tasks / to-do | Medium | Medium | Summary, description |
| ADHD focus | Medium | Medium | Description (once) |

Plover's fastest wins are "cute", "buddy" and "body double": no large timer or
blocker shows a character on the page next to your task steps.

**Rules:** never name a competitor in the listing (store keyword-spam policy).
"Pomodoro" is a registered trademark; many listings use it, but it is a known
risk.
