# Pomodoro, focus and site-blocker paywalls: competitor research and Pro recommendations for Plover

Checked 2026-12-09. Raw data: [`2026-12-pomodoro-paywall-data.csv`](2026-12-pomodoro-paywall-data.csv) (34 products, one row each, with sources and a verification note).

**How to read the evidence.** "Verified" means read on the product's own pricing page or official file on 2026-12-09. "Store" means App Store or Chrome Web Store figures seen through search snippets or third-party paywall trackers (Adapty, App Pricing Lab); store prices change often and vary by country. "Unverified" means only one secondary source, or sources disagree. Every price is USD.

## Executive summary

1. **Almost nobody charges for a 25-minute Pomodoro.** Of the 34 products, none caps free work blocks below 25 minutes. The ones that gate timer length (Session, Flow, Focus Keeper) gate *custom* durations and keep the standard 25/5 timer free. Plover's planned gate (free work blocks up to 15 min) is stricter than every competitor found and puts the method's default length, which Plover itself defaults to (DESIGN §4.5: 25/5/15), behind the paywall. This is the highest-risk decision in the plan.
2. **Limiting blocked sites is a normal gate, and 3 is at the strict end.** BlockSite (5 sites + 1 category now; 3 in older reviews), Intentional (10 sites, earlier 3), Opal (3 rules), one sec (1 app) and Forest (Time Guard on 1 app/site) all cap the free list. But free, unlimited blockers are one click away in the Chrome Web Store: StayFocusd (700K users), LeechBlock NG (open source), and Cold Turkey and Freedom (unlimited blocklists free, they gate *schedules and locking* instead).
3. **What the market puts on paid**, in order of how often it appears: longer stats history and analytics; custom/advanced timer settings; unlimited blocklists, schedules and recurring blocks; strict/locked modes; sync and backup; cosmetics, themes and sounds; ad removal; integrations.
4. **Price bands.** Pomodoro-only apps: $1.49-$4.99/mo, $9.99-$39.99/yr, lifetime $11.99-$54. Cute companions: $1.99-$9.99/mo, $14.99-$69.99/yr, lifetime $29.99-$39.99. Blockers: $8.99-$19.99/mo, $39.96-$99.99/yr, lifetime $29.99-$399. Yearly plans are usually 33-63% cheaper per month than monthly; Plover's placeholder yearly ($53.89 against $4.99/mo, 10% off) is well outside that norm.
5. **7-day trials are the norm** (Session, Freedom, Opal, Cold Turkey, Pomodor, Finch, Tiimo, Clockify), usually tied to the yearly plan. Session starts its trial when you create an account, which fits Plover because sign-in is already required.
6. **Cute companions earn money without guilt by selling delight, not relief from pain.** Focus Friend, Finch and Forest keep the core loop free and sell cosmetics, extra content and comfort. That is the model Plover's tone (DESIGN §1.3: "never guilt, streak resets or punishment") points to.

## Comparison table

M = monthly, Y = yearly, L = lifetime. "-" = none. Full detail and URLs in the CSV.

| Product | Platform | Free tier | M | Y | L | Main paywalled features | Trial | Upsell style | Evidence |
|---|---|---|---|---|---|---|---|---|---|
| Pomofocus | Web | Timer, custom durations, reports (day/week/month), 3 templates, ads | $3? | $18? | $54? | Projects, yearly report, CSV export, >3 templates, Todoist, webhooks, no ads | ? | Feature list | Features verified; prices unverified |
| Pomodor | Web | Timer (no ads), 3 projects, stats to 28 days | $3 | $18 | $54 | Up to 100 projects, longer stats history | 7 d | Limit counter | Verified |
| Marinara | Chrome ext | Everything, open source | - | - | - | - | - | - | Verified |
| Session | Mac/iOS/Win/Android | Unlimited timers, fixed durations, 2 days of analytics | $4.99 | $39.99 | - | Custom durations, full log, blocking (Mac), sync, backup, dark mode, shortcuts | 7 d on sign-up | Trial then downgrade; student 30% off | Verified |
| Flow | Mac/iOS | Preset durations | $1.49 | ~-50% | - | Fully custom durations | Yes | Soft | Verified |
| Be Focused | Mac/iOS | Timer with ads | $2.99 | $12.99 | $24.99 | No ads, Pro features | ? | Ads | Store |
| Focus Keeper | iOS | Timer; users report no custom length | $3.99 | $34.99 | - | Custom durations, chimes, themes | ? | Hard walls (user complaints) | Store + reviews |
| Focus To-Do | All + Chrome ext | Local-only, limited history/noise | $1.99 | ? | $11.99 | Sync, full stats, backup, white noise | ? | Soft | Store; split conflicts |
| Flowmodoro apps (3) | iOS | 7-day history, ads | $1.49-3.99 | $9.99-12.99 | $24.99-29.99 | History >7 days, themes, no ads | 7 d (one) | Launch discounts | Store |
| Forest | iOS/Android/ext | Timer, blocking, 1 app/site Time Guard, 1 soundscape, basic stats; ads never during focus | $5.99 | $35.99 | (legacy) | Soundscapes, multi-app Time Guard, analytics, tags, seasonal trees, 3x coins, real trees, pauses, no ads | Yes | Cosmetic/comfort | Features verified; prices store |
| Flora | iOS/Android | Core timer and blocking | - | - | - | Opt-in paid real-tree planting | - | Pledge | Partly verified |
| Focus Friend | iOS/Android | Timer, breaks, basic rewards, no ads | $1.99-3.99 | $14.99-19.99 | $29.99-39.99 | Pro + bean skins $2.99-5.99, decorations | ? | Cosmetic store + lifetime offer | Store + Adapty |
| Finch | iOS/Android | Core self-care loop, no intrusive ads | $9.99 | $69.99 | - | Customisation, 100+ exercises, prompts, habit depth | 7 d (Y) | Soft; Plus can be gifted | Reviews; gift on official site |
| Study Bunny | iOS/Android | Timer, coins, ads | - | - | - | Coin/carrot packs $0.99-69.99, no-ads bundles | - | Ads + consumables | Store |
| FocusBunny | iOS | Daily free focus starts | $4.99 | $24.99 | $49.99 | Exam planner | ? | Soft | Store |
| Otto | Chrome ext | Timer + blocker, "generous limits", previews of Pro | ? | ? (1-yr plan) | ? | Schedules, URL blocking, task timers, autoblock, analytics | Previews instead | Preview then upgrade | Official site; prices not found |
| BlockSite | Chrome ext/mobile | 5 sites + 1 category (older: 3 or 6) | $3.99-19.99 | $23.99-47.90 | - | Unlimited sites, categories, password, schedules, sync | 3 d (old) | 50%-off banners, heavy price testing | Store + Adapty; conflicts |
| StayFocusd | Chrome ext | Everything (700K users) | - | - | - | - | - | - | Store listing |
| LeechBlock NG | Chrome/Firefox | Everything, open source, donations | - | - | - | - | - | Donation ask | Store via search |
| Intentional | Chrome/Firefox | 10 sites, 1 schedule | ($4.99 old) | - | $29.99 | Unlimited sites/schedules, YouTube clean-up, Focus Lock | None (30-d refund) | Limit counter | Verified |
| Freedom | All + ext | Unlimited blocklists, manual sessions, unlimited devices, sounds | $8.99 | $39.96 | $99.50 (list $199) | Scheduling, recurring, Locked Mode, sessions 2h+ | 7 d (Y) | 50%-off lifetime anchor | Verified |
| Cold Turkey | Mac/Win | Site blocking, exceptions, timed blocks, stats | - | - | $39 (some say $45) | App blocking, schedules, locking, breaks/allowances | 7 d | Pay once | Features verified; price third-party |
| Opal | iOS/Android/Mac | 3 rules, basic timers, today-only score | $19.99 | $99.99 | $399 | Hard Mode, unlimited rules, Allow Only, score history | 7 d (Y), 3 d (M) | Trial-first; student 50% | Verified |
| one sec | Mobile/Mac/ext | 1 app | $2.99-6.99 | $19-19.99 | $99.99? | Unlimited apps, strict blocks, schedules, websites | Yes | Limit counter; student 50% | Help page + store; conflicts |
| Focusmate | Web | 3 sessions/week | $12 | $96 | - | Unlimited sessions | Free tier | Hard usage cap | Verified |
| Centered | Mac/Win | Basic focus, limited sessions, ads | $10 | ~$80? | - | AI coach, music, nudges, notification blocking | 3 d | Trial | Third-party |
| Structured | Apple/Android/Web | Timeline, inbox, timer, sync | $2.99-6.99 | $19.99-29.99 | $64.99-99.99 | Calendar import, recurring, routines, AI | Some regions | Soft | Store; wide spread |
| TickTick | All | Pomodoro free; 9 lists x 99 tasks; basic stats | - | $49.99 | - | More lists, calendar views, focus sounds, full stats | ? | Limit counters | Official price; timer split from reviews |
| Todoist | All | 5 projects, 1 week history, no timer | $7 | $60 | - | More projects, history, calendars | ? | Limit counters | Verified |
| Toggl Track | All | Up to 3 users, timers, focus mode | $12/user | $108/user | - | Team/report features | 30 d | Team upsell | Verified |
| Clockify | All | Pomodoro free, up to 5 users | $4.99/seat | $47.88/seat | - | Team/admin features | 7 d auto | Auto trial | Verified |
| Super Productivity | All | Everything, open source | (~EUR 3 sync?) | - | - | Optional sync only | - | Donations | Via search |
| Tiimo | Mobile/Web | Basic planner, 1 profile | $7.99-12? | $42-79.99? | - | Full planner, AI, web | 7 d (Y only) | Trial on yearly | Third-party; conflicts |
| Tomato timers | Web | Basic timer, ads | - | - | - | - | - | Ads | Not checked this session |

Not reached: LeechBlock's own site (blocked by this session's network) and Finch's help centre (HTTP 403). Forest's Chrome extension price on its own is not published; Forest says Plus pricing "varies by region and platform".

## Patterns

### What is commonly free
- **The standard timer at 25/5 with a long break.** Free everywhere (Marinara, Pomofocus, Pomodor, TickTick, Clockify, Session, Flow, Forest, Focus Friend). Even apps that gate durations (Session, Flow) leave the standard Pomodoro free.
- **Basic blocking.** Free with a cap (BlockSite, Intentional, Opal, one sec, Forest) or free without one (StayFocusd, LeechBlock, Freedom, Cold Turkey, which charge for schedules and locking instead).
- **Recent stats.** Today, this week or the last 7-28 days are free (Pomodor 28 days, Flowmodoro 7 days, Opal today only, Session 2 days, Todoist 1 week).
- **Dark mode** is free almost everywhere; Session is the outlier that charges for it.

### What is commonly paid
| Gate | Products | Notes |
|---|---|---|
| Long stats history and deeper analytics | Pomodor, Pomofocus (yearly report), Session, Flowmodoro, Forest, Opal, TickTick, Focus To-Do, Todoist, Otto | The most common gate. Users feel it only after weeks of use, so it rarely blocks the first experience. |
| Custom timer lengths | Session, Flow, Focus Keeper | Always custom lengths, never the 25-min default. Focus Keeper draws complaints for "get Pro" walls. |
| Unlimited blocklist | BlockSite, Intentional, Opal (rules), one sec, Forest (Time Guard) | Caps range from 1 to 10. |
| Schedules and recurring blocks | Freedom, Cold Turkey, Intentional, Otto, one sec | Often the main reason power users pay. |
| Strict/locked modes | Freedom (Locked Mode), Cold Turkey (locking), Intentional (Focus Lock), Opal (Hard Mode), one sec (Cheat Lock) | A paid "help me commit" feature. |
| Sync and backup | Session, Focus To-Do, Super Productivity (optional), BlockSite | |
| Cosmetics, themes, sounds | Forest (trees, soundscapes), Focus Friend (beans, decorations), Finch, Flowmodoro, Be Focused, TickTick (sounds) | The main lever for the cute apps. |
| Ad removal | Pomofocus, Be Focused, Forest, Study Bunny, Flowmodoro | Not relevant: Plover has no ads. |
| Projects and templates | Pomofocus (3 templates), Pomodor (3 projects), Todoist (5 projects), TickTick (9 lists) | |

### Price points
- **Monthly:** $1.49-$4.99 for timers, $1.99-$9.99 for companions, $8.99-$19.99 for blockers. Median across consumer single-user products is about $4.
- **Yearly:** most land at $18-$40. Yearly runs 33-63% cheaper per month than monthly: Session 33%, Focusmate 33%, Pomodor 50%, Flow 50%, Opal 58%, Freedom 63%.
- **Lifetime** is common among timers and blockers: Focus To-Do $11.99, Be Focused $24.99, Intentional $29.99, Focus Friend $29.99-$39.99, Cold Turkey ~$39, Pomodor $54, Freedom $99.50, Opal $399. It is usually about 2-3x the yearly price. Forest stopped selling its one-time Pro in December 2025 and moved to a Plus subscription, which shows lifetime deals can be retired later as long as existing owners keep what they bought.
- **Discounts:** student pricing is common (Session 30%, Opal up to 50%, one sec 50%). Fake-anchor "50% off" pricing is used by BlockSite and Freedom (lifetime "$199" shown at $99.50).

### Trials
- 7 days is the standard (Session, Freedom, Opal yearly, Cold Turkey, Pomodor, Finch yearly, Tiimo yearly, Clockify). Opal monthly gets 3 days; Centered 3 days; Toggl 30 days (B2B).
- Session and Clockify start the trial automatically at sign-up, no card. Freedom, Opal, Finch and Tiimo attach the trial to the yearly plan to steer people to it.
- Otto offers "limited previews" of Pro features instead of a trial; Focusmate's 3 free sessions a week work as a permanent trial.

### Upsell presentation
- **Limit counters** (Intentional, Pomodor, Todoist, TickTick, one sec): you see the number and the cap before you hit it. Calm and honest.
- **Trial then gentle downgrade** (Session, Clockify, Otto's 1-year plan, which drops back to free when it ends).
- **Hard walls** (Focus Keeper; Focusmate's weekly cap). Focus Keeper's reviews show people resent a wall on something that used to work.
- **Aggressive** (BlockSite: 50%-off banners and constant price testing, monthly prices from $3.99 to $19.99 on one app).
- **Cosmetic store** (Focus Friend, Study Bunny, Forest coins).

## How cute and companion apps monetise without guilt

- **Focus Friend (Hank Green, 2025).** Free, no ads, the whole focus loop free. Money comes from bean skins ($2.99-$5.99), decorations and a cheap Pro ($1.99-$3.99/mo, $14.99-$19.99/yr, $29.99-$39.99 lifetime). Green's own framing, as reported: purchases make the bean "more personalizable without making the app run better". Adapty estimates about $100K/month (third-party estimate, not confirmed). This is the closest analogue to Plover.
- **Finch.** The core self-care loop is free and the pet is never punished. Plus ($9.99/mo or $69.99/yr per reviews, 7-day trial) sells customisation and *more content* (exercises, prompts). Finch also lets people **gift Plus** to friends, which turns paying into a kind act rather than a toll.
- **Forest.** Free since December 2025 "with no credit card or time limit"; ads exist but "never during active focus sessions". Plus sells comfort and delight (soundscapes, seasonal trees, analytics, real trees). Forest does still lean on loss aversion (leaving kills your tree), which Plover's tone rules out. It softens this ("dead trees stay as a record, not a judgment") and sells *pauses* on Plus, so the paid tier reduces the guilt rather than adding to it.
- **Flora.** Everything is free; you pay only if you choose to plant a real tree. Payment is framed as a pledge, not unlocking.
- **Study Bunny.** Ads and consumable coin packs up to $69.99. Reviews complain about ads. A pattern to avoid.

**The lesson:** the companion is never held hostage. The core loop and the character's feelings are free. Paid tiers add expression (how the buddy looks, where it lives), comfort (sounds, pauses) and depth (history, insight). Nothing paid is presented as the buddy being sad, sick or disappointed.

---

## Recommendations for Plover

Context: Plover is a Chromium extension with a cute buddy, a Pomodoro timer with check-ins, site blocking, focus mode and read-only Google Calendar (DESIGN §1.5, §4). AI step suggestions are scrapped for now, so Plover has no compute cost per user. Sign-in is required. Entitlement is `public.profiles.plan` ('free' | 'paid'), and placeholder prices are $4.99/mo and $53.89/yr.

### 1. Evaluating the two chosen gates

#### Gate A: free blocks up to 3 sites (Pro: more than 3)

**Verdict: within the market, at its strict end. Keep it, but watch it, and consider 5.**

- **For:** a capped blocklist is the most common free-tier limit among blockers (BlockSite, Intentional, Opal, one sec, Forest). It is easy to understand and easy to show as a counter. 3 matches Opal's 3 rules and BlockSite's older 3-site cap.
- **Against:** the main competitors have moved *up*. BlockSite now allows 5 sites plus a category; Intentional went from 3 to 10. StayFocusd and LeechBlock are free and unlimited, and Freedom and Cold Turkey give unlimited blocklists free. A typical "social" set (YouTube, Reddit, X, Instagram, TikTok) is already more than 3, so many users will hit the cap while setting up for their first session (a hypothesis; we have no Plover data yet).
- **Churn risk: moderate.** Blocking is one of five features and not Plover's differentiator (the buddy is). Someone who wants unlimited free blocking can add StayFocusd next to Plover and still use the buddy and timer, which is a weaker but not lost relationship. The real risk is a first-day wall before the user has met the buddy.
- **Suggestions:**
  - Show the counter from the first site ("2 of 3 sites on the free plan"), as Intentional and Pomodor do, so the cap is never a surprise.
  - When a free user adds a 4th site, keep it in the list as **saved but not blocked**, with one line: "Free blocks 3 sites at a time. Plover Pro blocks all of them." The user chooses which 3 are on. Never delete sites on downgrade (Otto's 1-year plan and Session both fall back to free without data loss).
  - If early data shows most new users hit the cap on day one, raise it to 5 (BlockSite's current number). The constant is meant to be adjustable.

#### Gate B: free work blocks up to 15 minutes (Pro: longer)

**Verdict: too strict. Recommend changing it before launch.**

- **No competitor does this.** Of 34 products, none caps a free work block below 25 minutes. The products that gate duration gate *custom* lengths and keep the 25-min default free: Session ("custom session and break durations" is Pro; fixed defaults are free), Flow (presets free, "fully customizable durations" Pro), Focus Keeper (users report they can't change length free, but the default is a full Pomodoro).
- **It contradicts Plover's own product.** The default work block is 25 min (DESIGN §4.5), the store title and listing sell a "Pomodoro timer", and the Pomodoro Technique is defined by the 25-minute block. A free "Pomodoro timer" that can't run a Pomodoro reads as bait in Chrome Web Store reviews, where Plover competes next to free Marinara, Pomofocus and StayFocusd.
- **It gates the core loop, not an extra.** Every companion app studied (Focus Friend, Finch, Forest, Flora) keeps the core loop free. Plover's buddy, check-in and focus mode all run inside a work block, so a 15-min cap shortens the whole product, not one feature.
- **Churn risk: high.** It hits on the first block (default 25 → wall or silent cap), it is visible in every session, and free alternatives are one click away.
- **Recommended replacement (pick one):**
  1. **Best fit with the market: presets free, custom lengths Pro** (the Session/Flow model). Free: work 15 or 25 min, short break 5, long break 15, blocks before long break 4. Pro: any value in the existing ranges (work 5-90, etc., `SETTING_RANGES`). Free users can still run classic Pomodoros; people who want 50/10 or 90-minute deep-work blocks pay.
  2. **Simplest change to the current plan: raise the cap to 25 min.** Free = up to 25 min (the standard); Pro = longer blocks (30-90). This keeps one constant and one rule, and the gate lands on deep-work users, the ones most likely to pay.
- If the owner keeps 15, at minimum set the free default to 15 so the first block never hits a wall, and avoid the word "Pomodoro" in free-tier copy for that length. This is not recommended.

### 2. Additional features to put on Pro (ranked)

Ranked by how well each fits the market, Plover's tone and its local-only privacy rules, and how little it harms the free experience.

| Rank | Feature | Status in Plover | Market precedent | Why |
|---|---|---|---|---|
| 1 | **Full history and insights:** History older than the last 30 days, the All time range, and **When you focus best** (§9.11 heatmap) | History built (§4.13); §9.11 planned | Pomodor (28 days free), Session (2 days free), Flowmodoro (7 days free), Pomofocus (yearly report), Forest, Opal, TickTick | The most common paid gate in the market. Users meet it only after weeks of value, so it never blocks a first session. Keep Today and This week free. |
| 2 | **Buddy cosmetics and rooms:** accessories, seasonal looks, room decorations, maybe a "buddy accessories as rewards" path (§9.14 mentions them) | Planned (gamification after launch; art not designed) | Focus Friend (beans, decorations), Forest (seasonal trees), Finch (customisation) | The proven no-guilt lever for cute apps, and the one most aligned with "the buddy is the product". Earned rewards stay free; Pro adds more looks. Depends on art. |
| 3 | **Custom timer lengths** (if Gate B becomes "presets free, custom Pro") | Built (stepper rows) | Session, Flow, Focus Keeper | Replaces the 15-min cap with a gate the market already accepts. |
| 4 | **Unlimited blocklist** (Gate A) | Built | BlockSite, Intentional, Opal, one sec, Forest | Already chosen; see §1. |
| 5 | **Backup to Google Drive** (§9.15) | Planned | Session (cloud backup), Focus To-Do (sync/backup), Super Productivity (sync is the only paid part) | Classic Pro feature that costs Plover nothing (the user's own Drive) and fits local-only data. |
| 6 | **Blocking schedules** (e.g. block these sites weekdays 9-12 without starting a timer) | Not designed; would need a §9 entry | Freedom, Cold Turkey, Intentional, Otto, one sec | The top reason power users pay for blockers. New design work, so lower on the list. |
| 7 | **Gentle commitment mode:** an opt-in longer pause before **Open for a few minutes** on the blocked page, or no peek during a block | Timed peek built (§4.6) | Intentional (Focus Lock, 10-min delay), Freedom (Locked Mode), Cold Turkey, Opal (Hard Mode) | Valued by users who ask for it; must stay opt-in and kind in wording. |
| 8 | **Smart calendar planning** (§9.13 "You're free until 11:00") | Planned | Structured (calendar import is Pro), Session (calendar automation is Pro) | Calendar read and heads-ups stay free (an MVP feature); the planning layer can be Pro. |
| 9 | **Weekly recap extras** (§9.12) | Planned | Opal score history, Forest analytics | Keep the recap card free (it brings people back); a "see all weeks" link can go to Pro. |

**Keep free, deliberately:**
- **The standard Pomodoro** (25/5/15) and the check-in.
- **Focus mode**, the buddy and its reactions, the mini player.
- **Calendar heads-ups** and conflict offers.
- **Dark mode and other accessibility settings.** Only Session charges for dark mode.
- **History export (CSV/JSON).** Pomofocus gates CSV export, but Plover's pitch is that data stays on the device. Charging people to take out their own data undercuts that trust.
- **Saved tasks and Start again (§9.10).** Task count caps (Pomodor, Pomofocus, Todoist) suit planners, not a buddy for one task at a time.

### 3. Price points

| | Placeholder now | Recommendation | Reasoning |
|---|---|---|---|
| Monthly | $4.99 | **$3.99** | Single platform (browser only), no AI and no sync today. Puts Plover beside Forest ($5.99), Pomodor ($3), Focus Friend ($1.99-3.99), Session ($4.99) and under the blockers ($8.99+). $4.99 is defensible if the buddy cosmetics ship. |
| Yearly | $53.89 (10% off monthly) | **$29.99** (about 37% off $3.99 x 12) | Market yearly discounts are 33-63%; 10% looks like a mistake next to Forest $35.99, Session $39.99, Freedom $39.96, Pomodor $18 and Focus Friend $14.99-19.99. |
| Lifetime | none | **$59.99** (offer a founding price of $49.99 for the launch month) | Common in this category (Intentional $29.99, Cold Turkey ~$39, Focus Friend $29.99-39.99, Pomodor $54) and about 2x yearly. With AI scrapped there's no ongoing compute per user, so lifetime is low risk. Forest shows a lifetime offer can be retired later as long as existing buyers keep it. |
| Student | none | **30% off yearly** with a .edu email or proof (Session's process) | Students are a named target user (DESIGN §1.2); Session, Opal and one sec all do this. |

If the website's Stripe prices stay as placeholders, change at least the yearly one: $53.89 for one year against $4.99/mo will read as a bad deal on the pricing page.

### 4. Trial

- **Recommend: 7-day Plover Pro trial that starts at sign-up, no card** (Session and Clockify model). Plover already requires sign-in, so this adds no extra step, and users meet the buddy with longer blocks and a full blocklist before any limit appears.
- On day 6 the buddy mentions it once: "Your Pro week ends tomorrow. Everything you've made stays." When it ends, apply the free limits without deleting anything (see the Gate A suggestion).
- **Needed for this:** the entitlement model only has `plan` 'free' | 'paid'. A trial needs a `trial_ends_at` (or `plan = 'trial'` plus an end date) written server-side, and the extension needs to treat an active trial as paid. That's a website/Supabase change and a DESIGN update; it should be a separate item, not folded into the gating PRs.
- Alternative if a trial is too much work for launch: Otto's "limited preview" model. For example, the first Pro feature a user touches works once with a short note.

### 5. Upsell UX that fits Plover's tone

These follow DESIGN §1.3 (encouraging, never guilt) and §5.2 (clarity).

1. **Counters, not surprises.** "2 of 3 sites on the free plan" in the blocklist; "Free plan: 15 or 25 min" under the work-length stepper. Seen before the limit, as in Intentional, Pomodor and Todoist.
2. **Gate at the moment of intent, inline, once.** When a free user tries a Pro thing: one sentence, **See Plover Pro** (opens tryplover.com/pricing) and **Not now**. No modal over the timer; no repeat in the same session.
3. **Never during focus.** No upsell while a work block runs, on the blocked page, or in the check-in. Forest says ads appear "never during active focus sessions"; Plover should hold itself to that for upgrades too.
4. **The buddy never sells or sulks.** The buddy can celebrate a new look after someone upgrades, but it never looks sad, cold or disappointed about the free plan, and nothing paid is framed as rescuing it. That is the Focus Friend and Finch pattern.
5. **No fake urgency.** No struck-through anchor prices, countdowns or "50% off today" banners (BlockSite, Freedom). They clash with the calm brand and with §1.3.
6. **Downgrade gently.** On a lapsed plan keep every setting and site; disable only what's over the limit and let the user choose which 3 sites stay on.
7. **One honest Pro page.** In Settings, a "Plover Pro" section that lists what Pro adds and what stays free forever, with a link to tryplover.com/pricing. Saying "free forever" builds trust (Forest: "no credit card or time limit").
8. **Gifting later.** A "Give Plover Pro" option (Finch's Plus Gift) suits a friendly brand and student audience; it's post-launch.

### 6. Summary of recommendations

1. Change Gate B: keep the 25-minute Pomodoro free. Either make presets free and custom lengths Pro, or raise the free cap to 25 min.
2. Keep Gate A at 3 sites with a visible counter and "saved but not blocked" overflow; be ready to raise it to 5.
3. Put long history and insights (§9.11), Drive backup (§9.15) and buddy cosmetics on Pro next; consider schedules and an opt-in commitment mode later.
4. Price at $3.99/mo, $29.99/yr and $59.99 lifetime (with a $49.99 founding price), plus 30% off for students.
5. Offer a 7-day Pro trial from sign-up with no card (needs a trial field in `profiles`).
6. Upsell only through counters and one-line inline prompts, never during focus, never through the buddy's mood, and never with fake urgency.
