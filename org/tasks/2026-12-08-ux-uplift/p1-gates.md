# P1 "Who I am" release gates (Setup + Look + Speed + joint session)

**Date:** 08/12/2026 · **Branch:** `claude/project-thread-gqnbiv` (local, not pushed)
**Gate owners in the room:** `design-director` (Michal Zur) + `ux-researcher` (Yarden Gabay) for the Experience gate (supervising), `qa-lead` (Efrat Sela),
`qa-visual-a11y` (Avigail Toledano), `qa-mobile` (Chen Mualem), `brand-guardian` (Gali Ben-Ami), `appsec-lead` (Gadi Ronen).
**Inputs:** proposals (design, data-eng, guardrails, product-growth), `p1-setup-handoff.md`, `p1-look-handoff.md`, `p1-speed-handoff.md`, `p1-joint-session.md`.
**Final screens:** `/mnt/project-files/gg-social/phase1-screens/final/` (49 PNG + page text; desktop 1440x900 @2x = `desk-*`, iPhone 14 = `mob-*`; seeded account = `*-3x-seeded-*`).

## Gates

| Gate | Owner | Decision | Evidence |
|---|---|---|---|
| **Experience** | `design-director` + `ux-researcher` | **PASS** (after fixes F1, F2, F3, F5, F6) | Brand-new empty accounts on `next start`: landing → sign-up → House rules → 7 steps → reveal → 9 app screens, desktop (all steps, Provisional score) and iPhone 14 (claim + platform, skip face/games/rank/squad). Card with number on screen at step 5 and on the reveal; the same number now stays on feed, profile, Edit card, Locker and Match. Seeded `nova_strike` sees "Finish your card · 3 of 6" with deep links. 0 page errors, 0 console errors, 0 dashes, 0 horizontal overflow, every route under 1.2 s locally. Ratings below. Before the fixes this gate was **FAIL** (F1, F2). |
| **QA** | `qa-lead` (+ `qa-mobile`) | **PASS** | `npm run lint` clean · `npm run typecheck` passes · `npx next build` passes · `BASE_URL=http://localhost:3500 npm run test:e2e -- --trace off`: **48/48** (desktop + mobile). Playwright walks above on both devices. |
| **Security** | `appsec-lead` | **PASS WITH CONDITIONS** | Review of `0010_player_setup.sql` and the setup/auth/reset code. 4 issues found and fixed in **`0011_setup_hardening.sql`** (applied to local Supabase, each checked as an authenticated user in SQL, see S1-S4). Conditions: tickets T1, T2 before public launch. |
| **Accessibility** | `qa-visual-a11y` | **PASS** (after F4, F7-F10) | axe-core WCAG 2 A/AA on every setup step, the reveal and all main screens, both devices and both accounts: **0 violations** in the final pass (before: 5 kinds, see F7-F10). Keyboard order on step 1: Skip → G TOKEN → Display name → Claim (disabled until valid). Reduced motion: every setup animation sits in `prefers-reduced-motion: no-preference`, HoloCard tilt is off, score shows at once. |
| **Brand** | `brand-guardian` | **PASS WITH CONDITIONS** | Primary buttons are Frost again (F4, STANDARDS + design proposal "single Frost CTA"). Saira 900 headings, cyan for data, circle avatars and caps, glossary words (G TOKEN, gg, drops, Rotation, GP's) checked on every screen. Condition: T6 (landing demo card label) is still with founders. |
| **Privacy / legal** | `privacy-counsel` + `age-compliance-counsel` | **PASS WITH CONDITIONS** | Birth month/year + terms version live only in `profile_private` (own row + admins, no client writes); neutral `player######` token (no email prefix); under-13 stops with nothing stored + one-day httpOnly cookie, and the DB refuses it too (trigger + `handle_new_user`). New in 0011: other players can no longer ask whether someone is a minor (S1). Conditions (from the setup handoff, still open): T3 EEA under-16 parent notice and minors' private-by-default Steam stats (Phase 2); T4 House rules acknowledgement is not stored. |

Not run here, still needed: **Data validity** (`research-methodologist` signs "Provisional · beta" wording and the provisional-0 formula), **Support readiness** (new copy: House rules, Provisional line on Match, "Link Steam for a measured score"), **T&S readiness** for House rules copy.

## Experience gate: screen ratings (1-5)

Brand-new account unless noted. Clarity = do I know what this is and what to do next. Delight = does it feel premium and worth coming back to.

| Screen | Clarity | Delight | Why (one line) |
|---|---|---|---|
| Landing | 5 | 4 | "Every game. One rank." + one Sign up; the demo card is still an illustration (T6). |
| Sign-up | 4 | 4 | Four fields and one checkbox, kind under-13 stop; the 3D scene is pretty but pushes the form below the fold on iPhone. |
| House rules | 5 | 4 | Three short cards and one CTA, about five seconds. |
| 1 Claim your tag | 4 | 5 | Live availability tick and the card typing along. The suggested token from the email can be 20 characters long. |
| 2 Your face | 5 | 4 | Twelve marks or a photo, instant on the card. |
| 3 Your setup | 5 | 4 | Caps pop onto the Rotation; letters now pass contrast. |
| 4 Your games | 5 | 4 | Search + tiles + "Main" badge colours the card. |
| 5 Get ranked | 4 | 5 | Steam or three answers → count-up to a real number with an honest "Provisional · beta". |
| 6 Your squad | 4 | 4 | Rival/above/below deltas make the picks feel personal; 3 preselected. |
| 7 Reveal | 5 | 5 | Card flip, Welcome Cap, Frost "Enter GG", share PNG, "Post your first GP". |
| Feed | 4 | 4 | Greeting, Finish your card, ticker and rail card now carry *your* number. Ticker label shortens to "SCORE · BETA" when it scrolls. |
| GP's | 4 | 4 | Full-bleed player with clear gg/reply/report rail; added a hidden h1. |
| Create | 5 | 4 | Three clear types, POST visible above the dock on iPhone. |
| Find | 4 | 3 | Clear tabs; on the local DB "New on GG" is crowded with QA accounts (seed hygiene, T7). |
| Profile | 5 | 5 | Ring and holo card show 625 + "Provisional · beta", Welcome Cap ring, a quiet Steam link. |
| Locker | 4 | 4 | Welcome Cap with "Setup reward"; drop rules said twice (counter + tip). |
| Pings | 5 | 4 | Honest empty state with one CTA (Post your first GP). |
| Edit card | 5 | 4 | Live preview now matches the profile (score + frame). |
| Match | 4 | 4 | Rivals and teammates on day one; now honest that a Provisional score is not used for matching. |
| Seeded "Finish your card" | 5 | 4 | 3 of 6, each chip deep-links to the step with "Exit setup". |

**Card + number within 5 minutes:** yes. The scripted desktop path (with pauses for screenshots) reached the score at 76 s and the reveal at 83 s; the skip path reaches the reveal in 24 s (card shows "Unranked · link to reveal", the honest state when rank is skipped).

## Fixes made in this gate

| # | Gate | Problem | Fix | Verified |
|---|---|---|---|---|
| F1 | Experience (blocker) | The Provisional score set in step 5 and shown on the reveal **vanished in the app**: feed ticker, rail card, profile ring + card, Edit card and Locker all said "Unranked · Your GG score is sealed". The player's first number disappears the moment they enter GG. | `getProvisional` / `scoreOrProvisional` in `src/lib/data.ts` read the existing `provisional_card()` RPC only when there is no measured score. `PlayerCard` got a `provisional` prop ("Provisional · beta" under the number); wired into feed ticker ("GG score · beta") and rail, profile ring + card, Edit card preview, Locker. Rank, Top, "Ranked players" and Find > Ranks still use measured scores only (founder decision a). Own profile with a provisional score shows "Link Steam for a measured score". | Desktop new account: 625 on feed, profile, Edit card (`desk-10`, `desk-14`, `desk-17`) |
| F2 | Experience (blocker), Accessibility | On iPhone the live setup card is ~135 px wide, so its `cqw` text was ~4 px and unreadable ("PLAYER CARD · S1", @token, "GG SCORE", "Unranked · link to reveal"), on every step and on the reveal. | Pixel floors on the card text (`max(3cqw, 8px)` etc.), the decorative "PLAYER CARD · S1" hides below a 13 rem card. | `mob-03`..`mob-09` |
| F3 | Experience | Match told a player with a Provisional score that their score is "sealed". | Honest line: "Your 625 is Provisional (beta), so these matches use your games only. Link Steam for rivals at your level". | `desk-18-match` |
| F4 | Brand + Accessibility | `btn-primary` was the Task-1 white-on-pink/violet gradient: against STANDARDS ("Primary buttons are Frost") and the design proposal ("single Frost CTA"), and white on `#b07bff`/`#ff2e88` is 2.95-3.5:1 on 13 px text (WCAG 1.4.3 fail) on the main CTA of every screen. | `btn-primary` = Frost with Void text (18.1:1) and a soft Frost glow, one utility in `globals.css`. | All screens; axe 0 contrast issues |
| F5 | Experience | "Enter GG" could be tapped before `reveal_card()` returned; the gate was then still on and the player bounced back to /setup. | Disabled (`aria-busy`) until the reveal resolves; a failed call resolves to "Your card is live" instead of hanging. | Reveal on both devices |
| F6 | Experience | The reveal says the Welcome Cap is "on your card now", but the feed rail card had no loadout. | `FeedRail` loads the loadout and passes it to the card. | `desk-10-feed` |
| F7 | Accessibility | `/gps` had no h1. | Hidden "GP's" h1. | audit `h1` |
| F8 | Accessibility | Squad step toggles said "Unfollow X, pressed" (label flipped together with `aria-pressed`). | Constant label "Follow X" + `aria-pressed`. | code review |
| F9 | Accessibility | axe `scrollable-region-focusable`: House rules swipe list on phones. | `tabIndex=0` + cyan focus outline. | axe 0 |
| F10 | Accessibility | axe `color-contrast`: unselected platform cap letters (PlayStation blue at 55 %), and white "Main" badge on pink (3.5:1). | PlayStation cap `#6E9BFF`, unselected caps 75 %, letters `aria-hidden` (name is printed under each cap); Void text on the pink badge (5.7:1). | axe 0 |
| S1 | Security / Privacy | `is_minor(uuid)` was executable by every signed-in player: anyone could test whether another player is under 18. | 0011: revoked from `authenticated` (only SECURITY DEFINER `suggest_follows` needs it). | `permission denied for function is_minor` as a player |
| S2 | Security (age gate bypass) | Sign up through the auth API without birth data, then call `reveal_card()` directly: the setup gate ended with no age or terms. | 0011: `reveal_card()` refuses a required account without birth month/year + terms (`hint = needs_age`). Existing (not required) accounts are unaffected. | RPC raises before `confirm_age_terms`, works after; second call `newly_granted = false` (idempotent) |
| S3 | Security (impersonation) | `handle_new_user()` took the G TOKEN from user metadata with no reserved/banned check, so a direct API sign-up could be `admin`, `support`, `gg_team`. | 0011: `g_token_refused()` (reserved list + `gg_*`/`admin*` + banned words); a refused metadata name falls back to `player######`. Seed (postgres) still works. | metadata `admin_x` → `player150189` |
| S4 | Security | After the cooldown, a direct profile update could take a reserved or banned G TOKEN (the list was only checked in `claim_g_token`). | 0011: `guard_username_change` checks `g_token_refused` for non-admins; Settings shows "That G TOKEN is not available. Try another." | `support` refused (`token_reserved`), normal rename works |

**Reviewed and fine:** RLS on `profile_private`, `profile_setup`, `provisional_scores`, `reserved_tokens` (own row / admin, no client writes); every new SECURITY DEFINER function has `set search_path = ''` and an `auth.uid()` check, and `setup_progress` / `suggest_follows` refuse other users; Welcome drop is idempotent (PK + `on conflict do nothing`), inactive in the catalogue so `roll_drop` never hands it out, one per account and cosmetic only; avatar uploads go to `avatars/<uid>/…` (0001 storage policy on the first folder = `auth.uid()`, 2 MB, PNG/JPEG/WEBP/GIF only, no SVG) plus the 0009 S-07 trigger; `safeNextPath` rejects `//`, `\`, control characters and other origins on login, `/auth/confirm` and `/setup?next=`; reset and confirm emails use `NEXT_PUBLIC_SITE_URL` (Host header only as a local fallback); sign-up and reset never reveal whether an email exists.

## Tickets

| # | Owner | Priority | Ticket |
|---|---|---|---|
| T1 | `be-auth-identity` + `appsec-lead` | High, before launch | `setNewPassword` accepts any signed-in session, not only a recovery session: a stolen or shared session can change the password without the old one. Require a recovery AAL/`amr` = `recovery` or the current password, or enable Supabase "secure password change". |
| T2 | `devops-vercel` | High, before launch | Set `NEXT_PUBLIC_SITE_URL` in Vercel and the auth redirect allow list (setup handoff), so reset/confirm links never depend on the Origin header; `/auth/confirm` should prefer it over `x-forwarded-host` too. |
| T3 | `age-compliance-counsel` + `youth-safety-specialist` | Phase 2 (carried) | EEA under-16 parent notice; minors' Steam stats private by default. |
| T4 | `privacy-counsel` + `policy-lead` (+ `be-schema-migrations`) | Medium | Decide whether House rules acknowledgement needs a stored timestamp. |
| T5 | `research-methodologist` | Medium | Data validity gate for "Provisional · beta" and the provisional-0 formula; confirm it may show on other players' profiles (it does, through `provisional_card`, signed-in viewers only). |
| T6 | founders via `chief-of-staff` + `brand-guardian` | Medium (carried) | Landing demo card ("Nova 847 · #3") needs an "Example" label or a real player. |
| T7 | `ops` | Low (carried) | Seed hygiene: QA accounts and "qabadword" posts in Find > New on GG and For you. |
| T8 | `fe-profile` + `motion-designer` | Low | iPhone (664 px visible): "Share card" on the reveal sits just under the fold; "Enter GG" is visible. Tighten the card to ~26svh or put Share beside Enter. |
| T9 | `ux-writer` | Low | Step 1 suggests a 20-character token from the email (`gatedesk179673317961`); suggest a shorter one (name part, max 14 + 2-3 digits). Locker and Pings show the drop rule twice (counter + tip). |
| T10 | `fe-design-system` | Low | Small mono text on HoloCard is resampled by the 3D tilt at DPR 3 (slightly soft, still readable after F2). Consider `transform-style: flat` for text layers or a 2D tilt on phones. |
| T11 | `platform-lead` | Low (process) | A stale `next start` from an earlier session held :3500 and served a rebuilt `.next` (CSS 500), which looked like an app bug during this gate. Bench and gate scripts should start on a free port and fail if it is taken. |

## Files changed
- New: `supabase/migrations/0011_setup_hardening.sql`, this file.
- `src/lib/data.ts` (`getProvisional`, `scoreOrProvisional`), `src/components/PlayerCard.tsx`, `src/components/RightRail.tsx`, `src/app/feed/parts.tsx`,
  `src/app/u/[username]/page.tsx`, `src/app/settings/{page,ProfileForm}.tsx`, `src/app/locker/page.tsx`, `src/app/match/page.tsx`, `src/app/gps/page.tsx`,
  `src/app/setup/{LiveCard,SetupFlow}.tsx`, `src/lib/setup.ts`, `src/app/globals.css` (`btn-primary`), `src/app/actions.ts` (reserved-token message).
- Local data left: accounts `gate.*@example.com` (local Supabase only).
