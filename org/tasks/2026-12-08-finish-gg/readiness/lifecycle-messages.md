# Lifecycle Messages

**Task:** finish GG end to end (W6) · **Owner:** `lifecycle-messaging` · **Supervisor:** `growth-lead` · **Date:** 08/12/2026

## Rules for every message
- Copy follows the `ux-writer` glossary: GP's, POST's, gg (lowercase), G TOKEN, Pings, Rotation, ALLY, drops, PRO tag.
- Global caps: max **1 lifecycle email per 3 days** and **3 lifecycle Pings per day** per player. Social Pings (gg, reply, follow, ALLY) are not lifecycle and are not capped here.
- Quiet hours for email: 23:00-08:00 Israel time. Send queued messages at 18:00 local.
- Every email has a one-click unsubscribe and a link to notification settings. Suspended or banned players get nothing.
- No fake urgency, no guilt copy, no "your friends miss you" lies.
- `{name}` = display name, `{gtoken}` = G TOKEN.

## Engineering dependencies
- Pings today support kinds `gg`, `reply`, `follow`, `ally` (`src/app/pings/page.tsx`). Lifecycle Pings need new kinds `system` and `drop` (handoff to `pm-pings-social`, W2 for `drop`).
- No email sender exists. Beta option: Supabase Auth email for welcome only; the rest wait for a free-tier sender chosen by `platform-lead`. Until then, email rows below are **off** and Pings carry the journey.
- Needs a per-player notification preference (email on/off) in `/settings`.

## 1. Welcome
| | |
|---|---|
| Trigger | Sign-up confirmed (profile created) |
| Channel | Email (once sender exists) + Ping at first open |
| Frequency | Once per account |

**Email subject:** Welcome to GG, {name}
**Email body:**
> You're in. GG is where your games, your GP's and your rank live together.
> Three things to do first:
> 1. Add your games to your Rotation.
> 2. Link Steam to unlock your skill score.
> 3. Post your first GP (up to 60 s).
> Every game. One rank.
> [Open GG]

**Ping:** Welcome to GG, {gtoken}. Add your games to your Rotation to get started.

## 2. First GP nudge
| | |
|---|---|
| Trigger | 48 h after sign-up, player has 0 GP's and 0 POST's, onboarding finished |
| Channel | Ping; email only if still 0 posts after 5 days |
| Frequency | Ping once, email once. Never again after the first post |

**Ping:** Got a clip you're proud of? Post your first GP. 60 seconds max.
**Email subject:** Your first GP is one tap away
**Email body:**
> Players on GG are posting their best moments from {top_game}. Yours could be next.
> Every 25 gg you receive earns you a drop, a cosmetic for your profile.
> [Post a GP]

## 3. Drop earned
| | |
|---|---|
| Trigger | New row in `player_cosmetics` from a drop (each 25 gg received) |
| Channel | Ping (instant). No email |
| Frequency | Every drop, but fold into one Ping if 2+ drops land within 1 h |

**Ping:** You earned a drop. Tap to reveal it.
**Ping after reveal (if rarest tier):** {rarity} drop. Only 1% of drops are this rare. Equip it on your profile.
Rarity names come from the `rarities` table (currently Common / Epic / Legendary, final names pending founders). Copy must read the name from data, never hard-code it.

## 4. Comeback
| | |
|---|---|
| Trigger | No session for 14 days, account active, had at least 1 post or 3 follows |
| Channel | Email first (day 14); one Ping at day 21 if they open the app from another device |
| Frequency | Max 2 comeback messages per inactive period, then stop. Reset only after the player returns |

**Email subject:** {count} gg waiting for you on GG
(use only when count >= 1; otherwise subject: "What's new on GG this week")
**Email body:**
> Since you left: {count} gg on your posts, {new_allies} ALLY requests, and this week's top GP's from {top_game}.
> Your skill score is still waiting for you.
> [Back to GG]
**Ping:** Welcome back, {gtoken}. Here's what you missed.

## Measuring
`product-analyst` tracks per message: sent, opened (email), clicked, and the target action within 48 h (first GP, reveal, session). Kill a message if unsubscribe rate > 2% per send.

---
Signed: `lifecycle-messaging` (Rinat Gabay) · reviewed by `growth-lead` (Nadav Shimoni) · 08/12/2026
