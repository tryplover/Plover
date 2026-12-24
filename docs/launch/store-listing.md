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

Lead with the bird, then the timer and blocking. The privacy details stay in the
dashboard's Privacy tab and the privacy policy.

Under 5 uses of every keyword, so the store's keyword-spam check has nothing to
flag. Every claim matches `docs/DESIGN.md`; change this text when a feature it
names changes.

```text
Plover is a cute little bird that sits on your web pages and keeps you company while you work. It runs a Pomodoro timer, blocks the sites that distract you and keeps your task list.

Meet Plover
Plover sits in a corner of the page and shows how much time you have left. It appears on the sites you allow. Click it to open the timer. Between sessions, it might peek, swoop or sneeze when you open it. You can drag it to any corner, change its size or hide it on any site.

Pomodoro timer
Pick 15 or 25 minutes and press Start timer. You get a 5-minute break after each session and a longer break after every 4 sessions.

Website blocker
Add YouTube, Reddit or any other site to your list. When you turn on Focus mode, those sites stay blocked until you turn it off. If you need a blocked site, Plover's stop page lets you open it for 1 to 15 minutes. Then Plover blocks it again.

Tasks and small steps
Add a task, like "Write the intro of my history essay", and split it into small steps. Tick off each step when you finish it. When a session runs out, Plover asks which step you finished. If a saved task is hard to start, you can do 5 minutes of it and then decide whether to keep going.

Insights
See your focus time and Pomodoros for today and this week, with a chart of each day. You can export your history to CSV or JSON.

Google Calendar
If you connect your calendar, Plover warns you before a session runs into a meeting.

Plover Pro
Plover is free. You need an account, and you can sign in with Google or email. Plover Pro adds:
• Any session length between 5 and 90 minutes
• Unlimited blocked sites. Free covers 3.
• A stopwatch for work with no set end time
• Presets you can save and switch between
• Your full Insights history. Free shows the last 7 days.
Pro costs $1.99 a month or $14.99 a year. New accounts get a 7-day Pro trial, and you don't need a card.

Plover works in Chrome, Microsoft Edge, Brave, Arc and other Chromium browsers. Press Alt+Shift+O to open it.
```

**Category:** Workflow and planning (under the Productivity group). **Language:** English.

## Screenshots (1280×800)

Screenshot 1 shows first; most visitors see only 1 and 2. Headline 56–64 px,
subline 28–32 px, one idea per slide. The app is a real capture; the large bird
beside it is a traced frame of an in-app animation, a different pose on each.

| # | Headline | Subline | Image | File |
| --- | --- | --- | --- | --- |
| 1 | A cute focus buddy for your browser | A Pomodoro timer, site blocking and small steps. | The popup's Timer tab: Sandy, 25:00 and **Start timer**. | `store-assets/screenshot-1-buddy.png` |
| 2 | Big task? Write small steps. | Add your own steps and tick them off as you go. | The popup during a focus block, with the task's steps under the timer. | `store-assets/screenshot-2-steps.png` |
| 3 | Distractions? Blocked. | Turn on Focus mode and the sites you pick stay closed. | The blocked page: **Back to work** and **Open for a few minutes**. | `store-assets/screenshot-3-blocked.png` |
| 4 | See what you got done. | Your focus time and Pomodoros, day by day. | The popup's Insights tab: today, this week and each day of it. | `store-assets/screenshot-4-history.png` |
| 5 | A little bird on your pages | Plover keeps your timer in the corner while you work. | A web page with the in-page player and its open panel. | `store-assets/screenshot-5-page.png` |

The store icon is `store-assets/store-icon-128.png`: the face icon as 96 px artwork with 16 px transparent padding, as the store asks. `extension/public/icon/128.png` is the same face filling the full 128 px. `store-assets/logo-1024.png` is the master logo: a flat, front-on Plover face (cream face, tan cap with the hairline traced from the 3D bird, eyes, teardrop beak, cheeks) on a rounded tile with the ink border. `store-assets/source/face-icon/` renders the icons and logo from `settings.json`; `store-assets/source/` holds the scripts for the other store images; rerun them after a UI change.

## Small promo tile (440×280)

The buddy peeking up on the right with happy closed eyes, "Plover" on the left, and one line under it:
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
| focus timer / study timer | High | High | Not used |
| study buddy | Medium | Low | Not used |
| focus buddy / focus companion | Low–medium | Very low | Title, summary |
| cute pomodoro / cute timer | Medium | Low | Title, summary |
| body doubling / virtual body double | Medium, growing | Very low | Not used |
| pomodoro with tasks / to-do | Medium | Medium | Summary, description |

Plover's fastest wins are "cute" and "buddy": no large timer or
blocker shows a character on the page next to your task steps.

**Rules:** never name a competitor in the listing (store keyword-spam policy).
"Pomodoro" is a registered trademark; many listings use it, but it is a known
risk.
