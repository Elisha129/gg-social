# UX Uplift: Product, Growth and Community proposal

**Task:** UX summit, founder feedback 08/12/2026 (Elisha: "no profile setup at all, the experience is a bit boring")
**Teams:** Product (`cpo`, `director-of-product`, `pm-onboarding`, `pm-profile-rotation`, `pm-feed`), Growth (`growth-lead`, `referral-viral`), Community (`head-of-community`, `events-tournaments`)
**Status:** Proposal only. No code is changed. It goes to `cpo` for scope, then to Design and Engineering for estimates.
**Sources:** screens in `/mnt/project-files/gg-social/task1-screens/`, `readiness/gtm-plan.md`, `lifecycle-messages.md`, `community-plan.md`, `org/STANDARDS.md`, migration `0006_drops_tokens_onboarding.sql`.

## 1. Problems (what a new player actually sees today)
1. **There is no identity moment.** Migration 0006 marked every existing account as onboarded, so existing players never see `/onboarding`. New players get only 3 pickers (platforms, games, follows). They never set an avatar, display name, bio, a checked G TOKEN, a main game or their player card. The avatar stays a letter in a circle ("Q").
2. **The hero promise is all dashes.** On `/feed` and `/profile`, SCORE, RANK and TOP show "—" until Steam is linked (desktop-feed.png, desktop-profile.png). "Every game. One rank." is the tagline, yet the first screen shows no rank. This is the biggest cause of "boring".
3. **The loops are open.** Players can post, but nothing says who will see it. A gg sends a Ping, but the 0/25 drop meter is shown only in the hero ticker. Rivals exist on `/match`, but nothing happens after you see them. `/ask` has no notion of who the experts are.
4. **Nothing is new tomorrow.** Weekly challenge, Top GP's and rank reveal live only in the Discord plan (community-plan.md), with no surface in the app. "SEASON 1 · LIVE" is a label with nothing behind it.
5. **The beta is small.** With 300 players spread over many games, "For You" is thin. An empty Following tab or Find result reads as a dead product.

## 2. The "aha" we design for
> **"GG already knows what kind of player I am, and I can show it."**
It lands when the player sees **their own player card with a real number on it** (a provisional or full score) inside the first 5 minutes, plus one person who plays the same game. Every first-session decision serves this moment.

## 3. First session (minutes 0 to 5): "Build your card"
This replaces `/onboarding` with a 5-step flow that ends on a card reveal. **Skip is allowed at every step**, but nothing a player has set is ever lost.
| Step | What the player does | What makes it feel premium |
|---|---|---|
| 1. Who you are | Avatar (upload or choose from 12 GG-styled presets), display name, G TOKEN with a live availability check and copy saying "you can change it once in the first 3 months, then every 2 years" | The holo card on the right updates live with every keystroke |
| 2. Your Rotation | Pick platforms and games as bottle caps, then mark one game as **Main** | Each cap "presses" onto the card shelf with motion |
| 3. Your rank | **Link Steam** (primary). Without Steam: a 3-question self-placement per main game (hours played, peak rank, playstyle), which gives a **Provisional** score with a dashed ring | The score ring fills. A "Skilled" or "Persistent" badge stamps on |
| 4. Your people | 6 suggested players: 2 from the same Main, 2 rivals at a similar score (`/match`), 2 seeded creators. ALLY or follow | Each suggestion card shows a shared game cap and the score gap |
| 5. Reveal | Full-screen card flip with the G TOKEN, score and Rotation, plus **Share my card** and **Post your first GP** | The single "wow" animation of the session. No confetti, no XP |

Rules: (a) **Re-entry for existing accounts.** Ship a migration that sets `onboarded=false` for profiles with no avatar AND no Main game, and show the flow once, as "Your card got an upgrade". (b) **Entry from everywhere.** Trigger it from the app shell in `src/proxy.ts`, not only from `/feed` and `/settings`. (c) "Provisional" copy must say "beta skill score" (GTM rule: never "accurate").

## 4. First week (day 1 to 7)
| Day | Moment | Owner |
|---|---|---|
| D0 | Card reveal, then a first GP prompt that pre-fills the challenge tag of the week | pm-onboarding |
| D1 | Ping "3 players in {main_game} gave gg this week. See your rivals." (once) | lifecycle-messaging |
| D2 | If 0 posts: the existing first GP nudge (lifecycle #2), now with "Your first GP gets a Rookie spotlight" | lifecycle-messaging |
| D3 | First gg received leads to a drop meter Ping ("1/25 to your first drop"). Only the first and the 20/25 milestone, never every gg | pm-drops-cosmetics |
| D5 | Provisional players get "Link Steam to lock your rank before Sunday's reveal" | pm-onboarding |
| D7 | **Week 1 recap card** (gg received, rank movement, new allies), shareable | referral-viral |

**Rookie spotlight:** a player's first GP gets a guaranteed slot in For You for 24 h, ranked among their Main game's followers. This is the single strongest fix for the fear that nobody will see a first post.

## 5. Core loops and what closes each one
| Loop | Today | Missing piece that closes it |
|---|---|---|
| **Create → gg → drops** | Post works and the drop is earned at 25 gg | Drop progress ring on the player's own posts and profile (gtm experiment #3). A "Locker drop" Ping with the reveal on tap. Equipped cosmetics shown on the post card in the feed, so others see the reward. That last part is the social proof that makes others create |
| **Compete → rank → rivals** | Score, `/match` list | **Rival pairs:** pin up to 3 rivals and get a weekly "You vs @rival" delta card ("you passed @x in CS2"). The rank change is the trigger to come back. Climbing past a rival sends a Ping to both (opt-in) |
| **Ask → expert status** | `/ask` exists, no status | An **Expert mark per game**: 5 answers marked helpful in one game gives "Expert · Valorant" on the card and the profile. Questions route to experts of that game by Ping (max 2 a day). Answers show the answerer's score for that game, which ties back to "One rank" |
| **Invite → ally** (new) | Not built | `?ref=` share card (gtm section 7). The friend lands on the inviter's card ("Where do you rank?"), and an ALLY is offered after sign-up |

## 6. Reasons to come back (tasteful, no Arena HUD)
- **Weekly challenge in the app:** a challenge banner at the top of the feed, a tag picker in Create, a live entries rail and a winner pinned for the next week. This moves community-plan ritual #3 from Discord into GG.
- **Sunday rank reveal:** an in-app "Reveal" story every second Sunday with top 10 per game, biggest climber and *your own* movement. It is private unless the player opts into a public score.
- **Seasons with meaning:** Season 1 runs 10/01 to 31/03/2027. A season-end card freezes your peak score as a permanent "S1" patch on the Rotation shelf. No battle pass and no XP bar.
- **Streaks done tastefully:** a **weekly** streak (posted or gave gg in N consecutive weeks), shown as a small flame next to the G TOKEN only after 3 weeks. One free freeze per month. No daily streak and no loss-guilt copy (lifecycle rules).
- **Notifications:** keep the lifecycle caps (3 lifecycle Pings a day). Add grouped Pings ("@a, @b and 6 others gave gg") and a **daily digest at 18:00** in place of drip pings.

## 7. Social proof and empty states (small beta)
- **No dead screens.** Every empty state gets an action and a real person. Following empty shows "Players who main {game}" with 3 ALLY cards. Find with 0 results shows the closest game plus "Be the first {game} player on GG, add it to your Rotation". Pings empty shows "Your first gg usually arrives within a day of your first GP".
- **Seeded supply before strangers:** 20 GG Creators × 3 GP's a week gives about 60 GP's a week from week 0. Founders and the team post 5 a day during closed beta. All seeded content is real and labelled with creator role, with no fake accounts and no bot gg.
- **Ruppin clubs as rooms:** a "Club" tag on profiles (Ruppin, then 3-5 clubs), plus a club leaderboard on `/ranks` filtered by club. A small pond makes ranks feel close ("#4 at Ruppin" beats "#212 overall").
- **Live counters, but only true ones:** "14 players online", "37 GP's this week in CS2". Hide a counter while it is below a floor (fewer than 5), and never inflate it.
- **Game coverage:** For You falls back from Main game, to Rotation games, to the global top. It must never show fewer than 10 items.

## 8. Profile completeness as a game
A **"Card power" meter** in 6 slots, shown as empty holo sockets on the player card itself (not a progress bar). Each filled slot adds a visible layer to the card:
avatar (portrait), Main game (background art), Steam / score (ring lights up), Rotation 3+ games (shelf), bio + 1 pinned GP (back of card), 3 ALLY (ally stripe).
All 6 filled unlocks the **"Full Card" holo finish**, a guaranteed Common cosmetic outside the 25 gg drop table, labelled "setup reward". Profile edits from `/u/[gtoken]` go through the same card editor, and G TOKEN rules are shown inline.

## 9. Ranked feature list
Effort: S < 1 week, M 1-3 weeks, L > 3 weeks (estimates by Product, to be confirmed by Engineering).
| # | Feature | Impact | Effort | Owner (lead → build) | Success metric |
|---|---|---|---|---|---|
| 1 | Re-onboarding migration + proxy trigger (fix 0006) | Very high | S | pm-onboarding → be-auth-identity | 90% of existing actives finish the flow in 14 days |
| 2 | "Build your card" 5-step flow with live card and reveal | Very high | M | pm-onboarding + pm-profile-rotation → ux-designer-profile, fe-profile | Onboarding completion ≥ 75%; avatar set ≥ 70% |
| 3 | Provisional score (self-placement) so no "—" on day 0 | Very high | M | pm-skill-score → research-methodologist sign-off | 100% of onboarded players see a number; Steam link ≥ 30% (gtm) |
| 4 | Empty-state pass on all screens + For You fallback | High | S | pm-feed → ux-writer, ux-designer-social | 0 empty screens in QA; D1 ≥ 45% |
| 5 | Card power meter + Full Card reward | High | S-M | pm-profile-rotation → fe-profile | 50% of activated players reach 6/6 in 7 days |
| 6 | Rookie spotlight for first GP | High | S | pm-feed → be-feed-ranking | First GP gets ≥ 3 gg in 24 h for 80% of new posters |
| 7 | Share my card / `?ref=` invite | High | M | referral-viral → pm-onboarding, fe-auth-landing | Referral rate 30% (gtm) |
| 8 | Weekly challenge in app (banner, tag, winner pin) | High | M | events-tournaments + pm-feed | 15 entries a week by week 4 (community plan) |
| 9 | Drop progress ring + equipped cosmetics shown in feed | Medium-high | S | pm-drops-cosmetics → fe-feed | First drop ≥ 25% in 14 days (gtm) |
| 10 | Rival pairs + weekly delta card | Medium-high | M | pm-matchmaking → pm-skill-score | 40% of Steam-linked players pin a rival; their D7 is +10 pts |
| 11 | Sunday rank reveal story (opt-in public) | Medium | M | head-of-community → pm-find-ranks | Reveal-day sessions 1.5× a normal Sunday |
| 12 | Expert mark per game in /ask | Medium | M | pm-next-game-expert | Median time to first answer < 6 h |
| 13 | Club tag + club leaderboard | Medium | S-M | events-tournaments → pm-find-ranks | 3 clubs with ≥ 15 members |
| 14 | Grouped Pings + 18:00 digest | Medium | S | pm-pings-social → lifecycle-messaging | Pings opened ≥ 40%; unsubscribe < 2% |
| 15 | Weekly streak flame + Season 1 peak patch | Medium | M | pm-profile-rotation + pm-skill-score | WAU/MAU ≥ 35% (gtm) |

## 10. Three-phase sequence
**Phase 1, "Who I am" (Dec 2026, before closed beta, about 2-3 weeks):** items 1, 2, 3, 4, 5, 6.
Gate: a new player sees their card with a number within 5 minutes, measured in a moderated test with 5 Ruppin students. Founders sign off on the reveal animation.
**Phase 2, "Why come back" (closed beta and Ruppin, weeks 0-3, Jan 2027):** items 7, 8, 9, 14, plus seeded creators live.
Gate: D1 ≥ 45%, activation ≥ 40%, ≥ 50% of GP's from non-seeded players by week 4.
**Phase 3, "Compete together" (clubs, weeks 3-6):** items 10, 11, 12, 13, 15. Rank reveal ships only after `research-methodologist` signs the score (W4).
Gate: D7 ≥ 25%, WAU/MAU ≥ 35%, review at week 6 (14/02/2027) with keep/kill per feature.

## 11. Guardrails (already decided, restated so design honours them)
- No XP bars, no skewed chips, no Arena HUD, no confetti. Premium motion is allowed in-app (07/12 decision).
- Bad language is flagged to admins only. Bios, display names and challenge entries go through the same `banned_words` flag, with no auto-block.
- G TOKEN: changeable for the first 3 months, then every 2 years. The flow states this before confirming.
- Drops stay tied to gg received. The single setup reward is labelled separately and is not a drop.
- No dark patterns: no contact upload, no fake counts, no guilt streaks, and lifecycle caps stay.

## 12. Open questions for founders (via `chief-of-staff`)
1. Is a self-reported Provisional score acceptable for the academic data story, if it is excluded from research data?
2. Should 0006 re-onboarding apply to all existing accounts, or only to incomplete ones (our proposal)?
3. Season 1 dates, and should the S1 peak patch be permanent?

Signed for the summit: `cpo` (Yael Shapira) · `growth-lead` (Nadav Shimoni) · `head-of-community` (Stav Rubin) · 08/12/2026
