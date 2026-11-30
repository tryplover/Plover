# How cute focus apps pull users in, and what Plover does or lacks

Date: 2026-11-30. Method: a research agent surveyed 11 competitor groups. A second, skeptical agent re-checked 21 of the load-bearing claims against their sources: 12 confirmed, 3 confirmed with caveats, 4 wrong or partly wrong, 2 unsupported. Only figures that survived that check appear below; corrections are noted inline. Store numbers drift, so re-check any figure before quoting it outside this doc.

**Bottom line.** The cute-app playbook (raise a character, collect cosmetics, keep a streak) was built for phones. There, the app *is* the screen, push notifications bring you back, and the OS knows when you leave. A browser extension has none of those. What decides an extension's fate is store ranking (installs minus uninstalls, ratings, the Featured badge), the first session, and (for Plover) whether the user grants the optional site permission that puts the buddy on their pages. Plover's character and its no-guilt rules are a good base. Its gaps are mostly in the first-run funnel, store distribution, and the reason-to-return loop it has already designed in §9 but not built.

---

## 1. Who we looked at

| App | Platform | Core loop | Verified scale and rating | Money |
|---|---|---|---|---|
| **Otto** | Chrome ext. | Pomodoro + blocker + tasks; focus earns "Essence Particles" that raise a friendship level (Stranger → Friend → Guardian). Listing: "no punishments or penalties for being distracted or missing a couple of days" | 60,000 users, 4.8★ (681), **Featured** badge | In-app purchases (what is gated is unverified) |
| **Forest** | iOS, Android, **Chrome** | A tree grows while you focus and dies if you leave the app; coins buy species and fund real trees | 60M+ downloads (self-reported); 2.1M real trees. **Chrome extension: 800,000 users, 3.1★ (1.4K)** | Forest Plus, coin packs |
| **Finch** | iOS, Android | Raise a bird by doing self-care goals; it goes on adventures; stones buy cosmetics | 4.9★ (781K ratings), Editors' Choice | Plus $5.99–$69.99 |
| **Focus Friend** (Hank Green) | iOS, Android | A bean knits while you focus; leaving makes it drop its needles; socks buy room decor | #1 US free app within days of a creator launch; 4.8★ (11K); Editors' Choice | Pro $3.99/mo, $19.99/yr, $39.99 lifetime; no ads |
| **Flora** | iOS, Android | Tasks grow plants that die if you leave; optional real trees; friend challenges ("see who kills a tree") | 2.5M+ users, 4.8★ (83K), 140K+ real trees | IAP and care subscription |
| **Study Bunny** | iOS | A study timer earns coins for bunny items | 4.7★ (22K) | Free with ads; no-ads tiers $14.99–$19.99 |
| **Cat and pet timers** (Tiny Timer, Cat Gatekeeper…) | Chrome ext. | Mascot + Pomodoro (+ blocker) | Tiny scale: Tiny Timer 514 users; Cat Gatekeeper 27 | Mostly free |
| **Focus Bear** | Desktop, mobile | ADHD routines + soft blocking ("a pause, not a wall") | iOS page: 13 ratings (the "30K users" claim was **unsupported**) | $2.99/mo ($1.99 student) |
| **Habitica** | Web, mobile | An RPG: missed dailies cost HP, and "death" loses a level | 4.1★ (UK, 399) | Subscription + gems |
| **Opal** | iOS | Scheduled app blocking; paid uncancellable "Deep Focus" | 4.7★ (92K), Editors' Choice | $59.99–$99.99/yr; no lifetime plan listed (the $399 lifetime claim was **wrong**) |
| **Pomofocus, Focus To-Do, Session** | Web, apps | A plain timer, no sign-up (Pomofocus) | Aggregator scores only | Cheap Pro tiers (prices unverified) |

Two findings changed the frame:
- **Otto has the Featured badge.** Chrome's own docs say the badge and the install-to-uninstall ratio feed store ranking ([discovery docs](https://developer.chrome.com/docs/webstore/discovery)). Nothing isolates Otto's friendship mechanic as the reason for its 60K users. Otto also discloses a **web history** permission for its analytics, which Plover forbids itself.
- **Forest's Chrome extension has 800K users at 3.1★.** A famous mascot brand gets installs; a weak in-browser experience gets bad ratings. The core loop matters more than the mascot.

Sources: [Otto](https://chromewebstore.google.com/detail/otto-pomodoro-timer-websi/jbojhemhnilgooplglkfoheddemkodld), [Forest](https://forestapp.cc/), [Forest for Chrome](https://chromewebstore.google.com/detail/forest-stay-focused-be-pr/kjacjjdnoddnpbbcjilcajfhhbdhkpgk), [Finch](https://apps.apple.com/app/id1528595748), [Focus Friend (NBC)](https://www.nbcnews.com/tech/tech-news/hank-green-focus-friend-app-rcna225967), [Focus Friend (App Store)](https://apps.apple.com/US/app/id6742278016), [Flora](https://apps.apple.com/app/id1225155794), [Study Bunny](https://apps.apple.com/us/app/id1478345385), [Tiny Timer](https://chromewebstore.google.com/detail/Tiny%20Timer/epajlbjodcppohbbdggajfemjagfopnm), [Focus Bear](https://apps.apple.com/app/id1673296334), [Habitica](https://apps.apple.com/gb/app/id994882113), [Opal](https://apps.apple.com/us/app/id1497465230), [Duolingo: improving the streak](https://blog.duolingo.com/improving-the-streak), [Duolingo: streak habit](https://blog.duolingo.com/how-duolingo-streak-builds-habit).

## 2. The strategies they use

Fit with Plover's rules (§1.3 no guilt, §1.5 non-goals, §2.3 the content script reads nothing, local-only data, sign-in required): **Fits**, **Fits with change**, or **Conflicts**.

### A. Acquisition: getting installed

| # | Strategy | Who | How it works | Evidence | Fit |
|---|---|---|---|---|---|
| A1 | **Creator or community launch** | Focus Friend | A big-audience creator announces it | #1 US free app within days (NBC) | Fits with change. A distribution bet, not a feature; high variance. Chrome has no "top free" chart. |
| A2 | **Store badge and ranking** | Otto | Featured badge (reviewed by hand) plus a keyword-rich title | Chrome docs: the badge and install/uninstall ratio drive ranking | **Fits**. Plover's privacy stance and MV3 build match the badge criteria. |
| A3 | **The store listing as the landing page** | Otto, Forest | Screenshots, a video and the tagline sell the character | Common practice; no causal data | Fits |
| A4 | **Review prompts after a happy moment** | Common in mobile apps | Ask for a rating at a high point | Rating count feeds ranking (Chrome docs) | Fits, if it never nags |
| A5 | **Zero-friction first run** | Pomofocus, Cat Gatekeeper | No account; the timer works immediately | Pomofocus's appeal in reviews | **Conflicts** with required sign-in (§1.4). An owner decision. |
| A6 | **Real-world impact** | Forest, Flora | Focus funds real trees | 2.1M and 140K trees, a strong PR hook | Conflicts for now (no payments, a new partner and host) |
| A7 | **Privacy and ad-free as the brand** | Focus Friend, Otto, Opal | "No ads", "data stays on your device" | Quoted in press and listings | **Fits**. Plover is stricter than Otto here, which is a selling point. |

### B. Retention: pulling people back

| # | Strategy | Who | How it works | Evidence | Fit |
|---|---|---|---|---|---|
| B1 | **Character as accountability** ("too cute to disappoint") | Finch, Focus Friend | Users do the task *for* the character | Review themes only; survivorship bias | Fits. This is Plover's core bet. |
| B2 | **A relationship that grows** | Otto | Focus time raises a friendship level; no decay | Present in a 60K/4.8★ extension; effect not isolated | Fits if it **never goes down** (#618) |
| B3 | **Soft failure** | Focus Friend (needles), Finch (the bird doesn't suffer) | Breaking off costs a little, nothing dies | Design intent in press | Fits in its honest form (stopping never costs anything, which is already true). "The buddy waits when you leave" needs a "you left" signal that Plover won't collect. |
| B4 | **Kill-on-leave** | Forest, Flora | The tree dies if you switch apps | Large apps, but mobile-only signal | **Conflicts**: guilt, and it needs tab monitoring. Forest's Plant Together kills *everyone's* tree. |
| B5 | **Punitive HP** | Habitica | Missed tasks cost health | Reviews say rewards feel like routine | **Conflicts** (§1.3) |
| B6 | **Forgiving streaks** | Duolingo, Finch | Streak freezes, milestone rewards | Duolingo: a 7-day streak makes a learner 2.4× likelier to return the next day; doubling freeze capacity gave +0.38% DAU. The "freeze cut churn 21%" figure is **not** in Duolingo's posts. Finch has reset anecdotes. | Fits with change. §9.14's soft weekly goal ("3 of 4 days", resets Monday, never a lost streak) is already the right form. |
| B7 | **Milestone celebrations** | Duolingo, Finch | An animation or reward at totals | Common | Fits (celebrate totals, not consecutive days) |
| B8 | **Recaps and stats** | Otto, Forest, Opal | Weekly focus report; Opal adds peer benchmarks | Common | Fits for self-only recaps; peer benchmarks conflict |
| B9 | **Cosmetic collection and a cosy home** | Finch, Focus Friend, Study Bunny | Currency buys decor and skins | Large apps, but mobile (the app is the screen) | Fits with change. Needs real art, and Plover's popup is rarely open. Later. |
| B10 | **Soft blocking and temporary unblock** | Otto, Focus Bear | A pause, not a wall; "unblock for a few minutes" | Otto lists it as a feature | **Fits**. The answer to §10's "blocking strictness" question (#605). |
| B11 | **Hard commitment mode** | Opal (paid) | Sessions you can't cancel | People pay for it on iOS | Conflicts. A browser block is bypassed in two clicks, so selling "uncancellable" invites refunds; also against the no-guilt tone. |
| B12 | **Co-focus and body doubling** | Forest, Flora, Focus Friend | Focus with friends live | Popular in study communities | Conflicts for the MVP: needs a server, a social graph and a new host |
| B13 | **A gentle daily presence** | Phones: home-screen icon + push. Extensions: **new-tab page** (Momentum, Tabliss) | A daily, unprompted impression | Momentum and Tabliss built products on it | Fits with change. An **opt-in** new-tab companion; a forced override earns bad reviews. |
| B14 | **Starting aids** | Focus To-Do (estimates), Focus Bear (routines) | Lower the cost of the first minute | Plover's target user "struggles to start" (§1.2) | Fits. §9.8 "Just 5 min" and §9.9 are already designed. |
| B15 | **An exit survey** | Common for extensions | `chrome.runtime.setUninstallURL` opens a one-question form | The only privacy-safe churn signal | Fits with change: adds tryplover.com to the allowlist and needs a §6 update |

## 3. Plover against the playbook

| Strategy | Plover today | Status |
|---|---|---|
| Character as accountability (B1) | Floating bird on every page, animation states (§1.3, §4.1) | **Have.** But the bird looks asleep in focus and doesn't react when you're blocked (#614). |
| Soft failure (B3) | Stopping parks the task and keeps time (§4.4); no streak resets | **Have** |
| Soft blocking (B10) | One-click "End focus early" ends everything | **Lack.** #605; §10 open question |
| Store badge, listing, review prompt (A2–A4) | Public listing with copy in `docs/launch/store-listing.md`; no badge plan, no review prompt | **Lack** |
| The buddy appears only after the optional permission grant | Welcome step 3 asks for all sites; the popup banner re-asks (§4.2) | **Partial.** No way to know how many users decline; the buddy is the hook. |
| First session "aha" | A 6-step welcome, sign-in at step 2 (§4.12) | **Partial.** #611 |
| Forgiving streak (B6) / milestones (B7) | §9.14 soft weekly goal designed, not built | **Planned** |
| Recap (B8) | History page (§4.13); §9.12 weekly recap designed, not built | **Partial / planned** |
| End-of-task payoff | 5-second celebration and Undo banner; §9.2 wrap-up designed | **Partial / planned** |
| Starting aids (B14) | §9.8 "Just 5 min": worker logic built, buttons not; §9.9 designed | **Planned, half-built** |
| A relationship that grows (B2) | None | **Lack.** #618 (needs a decision) |
| Daily presence (B13) | None. The buddy can't draw on the new-tab page | **Lack** |
| Churn signal (B15) | None | **Lack** |
| Privacy brand (A7) | Stronger than Otto's (no history permission, local tasks) | **Have.** Say it louder in the listing. |
| Zero-friction first run (A5) | Sign-in required | Conflicts with a constraint; owner decision (#611) |
| Kill-on-leave, HP, hard commitment, co-focus, real trees, cosy economy | — | **Deliberately not doing** (guilt, monitoring, servers, payments, art) |

## 4. Recommended order for Plover

Re-ranked by the skeptic for an extension specifically, with confidence levels:

1. **Win the first session and the permission grant** (high). The buddy is invisible without the all-sites grant, and early uninstalls hurt ranking. → #611, plus a new issue to measure the grant rate and add an exit survey.
2. **Store presence** (high): apply for the Featured badge, a listing that shows the bird moving on a real page, and a gentle review prompt after a celebration.
3. **Ship the designed reason-to-return loop** (medium): §9.14 weekly goal, §9.12 recap, §9.2 wrap-up.
4. **Finish the starting aids** (medium): §9.8 "Just 5 min" UI and §9.9.
5. **Soft blocking** (medium): #605. Otto and Focus Bear both use it, and it settles §10.
6. **A relationship that only grows** (medium-low, needs art): #618.
7. **An opt-in new-tab companion** (low-medium): test after launch.
8. **A creator or community launch** in ADHD and study circles (low confidence, high variance): a go-to-market task, not a feature.

Deliberately dropped: kill-on-leave, punitive HP, paid hard commitment, co-focus, a cosmetics economy, and monetisation tiers (Plover has no payments).

## 5. Caveats

- No competitor publishes D1, D7 or D30 retention. "Works" for the cute apps means ratings and review themes, which carry survivorship bias. Duolingo's first-party numbers are the only causal data, and they come from a push-driven mobile app.
- Corrected during verification: Focus Bear's price and users, Opal's lifetime plan, Flora's tree count, Forest's country count (now 157), Otto's tagline (now "Block sites, Focus mindfully"), and Finch's "27% of negative reviews mention price" (Appbot's own counts give 13.8%).
- §1.5 still lists "a public listing" as after-launch, while §1.4 says the listing is public. One of them is stale.
