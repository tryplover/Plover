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
Plover is a cute focus buddy that keeps you company while you work in your browser. Open it, press Start timer, and a little bird runs a Pomodoro timer next to you. Turn on Focus mode and it blocks the sites that pull you away.

PLOVER IS PRIVATE
• Plover asks for no site access when you install it. You choose where the buddy appears.
• It never reads the page you are on and never logs your browsing history.
• Your to-do list and history stay on your device.
• Free account: sign in with Google or email in seconds.

WHAT YOU GET

✦ The clock comes first
Open Plover and the clock is right there: 25:00 and Start timer. Pick 15 or 25 minutes. Work, rest for 5, and take a longer break after every 4 rounds.

✦ Break big tasks into small steps
Add a task, like "Write the intro of my history essay," then the small steps in your own words. Reorder, edit or delete any step. When a session ends, Plover asks which step you finished, and one click ticks it off.

✦ Website blocker for deep work
Add YouTube, Reddit, X, Instagram or anything else to your list. While Focus mode is on, those sites show a calm stop page instead.

✦ Focus mode in one switch
Turn on Focus mode and the sites on your list stay blocked until you turn it off. Plover sits quietly at the side of your screen, and your timer runs on its own.

✦ A study buddy on every page
Plover sits in a corner of the page and holds a clock with your time left. Think of it as a virtual body double: someone to work next to. Drag it to any corner, pick its size, or hide it on any site.

✦ Insights
See today's and this week's focus time and Pomodoros, and this week day by day. Export your history to CSV or JSON.

✦ Google Calendar heads-up (optional, read-only)
Connect your calendar to get a warning before a session runs into a meeting.

PLOVER PRO
Plover is free to use. Plover Pro adds:
• Any session length, not just 15 or 25 minutes
• Unlimited blocked sites (Free covers up to 3)
• A stopwatch for open-ended work
• Presets you can save and switch between
• Your full Insights history (Free shows the last 7 days)
Pro is $1.99 a month or $14.99 a year. New accounts get a 7-day Pro trial, no card needed.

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
| 1 | A cute focus buddy for your browser | A Pomodoro timer, site blocking and small steps. | The popup's Timer tab: Sandy, 25:00 and **Start timer**. | `store-assets/screenshot-1-buddy.png` |
| 2 | Big task? Write small steps. | Add your own steps, tick them off as you go. | The popup during a focus block, with the task's steps under the timer. | `store-assets/screenshot-2-steps.png` |
| 3 | Distractions? Blocked. | Turn on Focus mode and the sites you pick stay closed. | The blocked page: **Back to work** and **Open for a few minutes**. | `store-assets/screenshot-3-blocked.png` |
| 4 | See what you got done. | Focus time and Pomodoros, kept on your device. | The popup's Insights tab: today, this week and each day of it. | `store-assets/screenshot-4-history.png` |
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
