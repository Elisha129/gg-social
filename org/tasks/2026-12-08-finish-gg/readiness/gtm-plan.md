# GTM Plan: GG Beta

**Task:** finish GG end to end (W6) · **Owners:** `cmo`, `growth-lead` · **Date:** 08/12/2026
**Budget:** near zero (free tiers, campus goodwill, founders' time). Any spend over 500 ILS goes to `cmo` and the founders.

## 1. Positioning
- **Tagline:** Every game. One rank. / כל משחק. דירוג אחד.
- **One line:** GG is the social network for players: post your GP's, earn drops, and get one skill score across every game you play.
- **For** competitive players aged 18-30 who play several games on several platforms **who** have no single place that shows how good they are,
  **GG** gives one rank built from real play data (Steam first), plus a feed made for gameplay.
- **Unlike** Discord (chat, no identity) or TikTok/Medal (clips, no skill), GG ties clips, rank and people together.
- **Proof points at beta:** GP vertical feed (60 s max), skill score with Skilled vs Persistent badge, rivals and teammates, drops every 25 gg.
- **Do not claim:** "accurate rank" or "official rank" until `research-methodologist` signs data validity (W4). Say "beta skill score".

## 2. Target players (beta)
| Segment | Where | Why they join | Size target |
|---|---|---|---|
| Ruppin students who game | Campus, student union, DS and CS faculties | Friends are there, see their own score | 150 sign-ups |
| Gaming club members (Israeli esports and university clubs) | Club Discords, LAN nights | Rivals, teammates, bragging rights | 100 sign-ups |
| Clip creators (small, 100-5k followers) | TikTok, YouTube Shorts, Discord | A feed that rewards GP's with gg and drops | 20 seeded creators |

## 3. Beta launch
- **Closed beta (week 1):** founders, friends, 20 seeded creators. Invite link only. Goal: find bugs, fill the feed before strangers arrive.
- **Ruppin campus (weeks 2-3):** stand at the student union, a "Get your rank" QR poster (brand book rules: no glow, Pink only for the logo and one number), short demo in DS/CS classes with lecturer approval (`academic-liaison` asks).
- **Gaming clubs (weeks 3-5):** 3-5 clubs. Offer a club challenge (best GP of the week) and club rank reveal night.
- **Gate:** launch to campus only after QA, security, T&S readiness and support readiness gates pass (WORKFLOW.md section 5).

## 4. Channels (all free)
| Channel | Owner | Use |
|---|---|---|
| Instagram + TikTok (@gg) | `social-media-manager` | Weekly top GP's, rank reveals, 15 s product clips |
| GG Discord | `discord-manager` | Beta feedback, challenges, announcements |
| Campus (posters, union stand, class demos) | `ambassador-program-lead` | First 150 players |
| Club partnerships | `events-tournaments` | Club challenges, LAN nights |
| Pings + email | `lifecycle-messaging` | Activation and comeback (see lifecycle-messages.md) |
| WhatsApp student groups | founders | Share invite link, one post per group, no spam |

## 5. Six-week launch calendar
Week 0 is prep. Beta must be working before the semester A deck (03/02/2027). Exam season overlaps; keep asks short.

| Week (starts) | Focus | Key actions | Owner |
|---|---|---|---|
| 0 · 03/01/2027 | Prep | Gates pass on beta build, Discord open, 20 creators invited, assets approved by `brand-guardian` | growth-lead |
| 1 · 10/01 | Closed beta | Invite link to friends and creators, daily bug triage, first "Top GP's" post | growth-lead, head-of-community |
| 2 · 17/01 | Ruppin soft launch | Union stand x2, QR posters, class demos, ambassador referrals | ambassador-program-lead |
| 3 · 24/01 | Ruppin push + first club | First rank reveal, first club challenge, referral leaderboard | social-media-manager, events-tournaments |
| 4 · 31/01 | Academic demo week | Live demo for the 03/02 deck with real numbers, "GG at Ruppin" recap clip | growth-lead, academic-liaison |
| 5 · 07/02 | Clubs | 2-3 more clubs, club rank reveal night | events-tournaments |
| 6 · 14/02 | Review | Metrics review vs targets, keep/kill experiments, plan for semester B | growth-lead, cmo |

## 6. Metrics and targets (beta, end of week 6)
Source: Supabase tables (`profiles`, `posts`, `post_likes`, `follows`, `allies`, `player_cosmetics`, `skill_scores`). `product-analyst` builds the queries; no third-party tracking without `privacy-counsel`.

| Metric | Definition | Target |
|---|---|---|
| Sign-ups | New `profiles` | 300 |
| Activation | % of sign-ups that, within 7 days, finish onboarding (games + platforms) **and** post 1 GP or POST **and** follow or ALLY 3 players | 40% |
| Steam linked | % of active players with `steam_id64` and a skill score | 30% |
| First drop | % of activated players who earn a drop in 14 days | 25% |
| D1 / D7 / D30 retention | Returned (any session or post) on day 1, 7, 30 | 45% / 25% / 12% |
| WAU/MAU | Stickiness | 35% |
| Creator output | GP's per week from seeded creators | 3 each |
| Referral rate | % of new players who came by an invite link | 30% |
| Health | Open flags older than SLA (tns-operations.md) | 0 |

## 7. Referral loop
1. Player sees their skill score or a rank reveal and taps **Share my rank** (card image with G TOKEN, score ring, badge).
2. Friend opens the link, sees the card and "Where do you rank?" and signs up.
3. On sign-up the friend is offered an ALLY request to the inviter (no auto-follow).
4. When the friend posts a first GP, the inviter gets a Ping. Both count toward the weekly referral leaderboard on Discord.
- Reward: recognition only for beta (leaderboard, shout-out). No drops for referrals, so drops stay tied to gg received (STANDARDS).
- Needs engineering: share card and invite link with `?ref=` (not built yet; ticket for `referral-viral` + `pm-onboarding`).
- No dark patterns: no contact upload, no fake urgency, no auto-messages to friends.

## 8. Experiment backlog (first 5)
1. Onboarding asks for Steam link before or after first post (activation).
2. "Share my rank" card vs plain link (referral rate).
3. Drop progress shown on profile vs only in Pings (gg given).
4. Weekly challenge Ping on Sunday vs Thursday (GP's posted).
5. Campus QR to sign-up vs to a public top GP (sign-up rate).

---
Signed: `cmo` (Lior Katz) · `growth-lead` (Nadav Shimoni) · 08/12/2026
