# UX uplift proposal: Data Science, Engineering (FE, BE, Mobile, Platform) and QA

- **Authors:** `cto` (Arik Ben-David) with `chief-data-officer`, `ds-lead`, `recsys-scientist`, `fe-tech-lead`, `fe-performance`, `be-architect`, `mobile-lead`, `qa-lead`
- **Date:** 08/12/2026 · **Trigger:** founder feedback (Elisha): "There is no profile setup process at all, and the user experience is a bit boring."
- **Status:** proposal only. No code changed. Read-only audit of `src/`, `supabase/`, `node_modules/next/dist/docs/`.
- Effort: S = under 1 day, M = 1 to 3 days, L = 4+ days (one engineer).

## 1. Profile setup: root cause (verified) and fix

**Verified root cause, 4 parts:**
1. `supabase/migrations/0006_drops_tokens_onboarding.sql:94-95` adds `profiles.onboarded_at` and backfills
   `onboarded_at = created_at`, so every player who existed on 08/12 (including the founders and all demo accounts) is "done" and never sees `/onboarding`.
2. The gate is one call, `needsOnboarding()` in `src/lib/onboarding.ts`, checked only in `src/app/feed/page.tsx:26` and `src/app/settings/page.tsx:17`.
   A new player who lands on a deep link (`/u/x`, `/gps`, `/match`, a shared post) or a `?next=` login (`src/lib/safe-next.ts`) skips it entirely.
3. `/onboarding` (`src/app/onboarding/OnboardingFlow.tsx`, 3 steps: platforms, games, follow) has **no avatar, display name, bio, G TOKEN or player card step**.
   The G TOKEN is auto-made from the email prefix (`0001_init.sql:175-189`, `handle_new_user`), so players get names like `player12345` and never see it.
4. Skip = finish: `skipOnboarding()` in `src/app/onboarding/actions.ts` calls `complete_onboarding()`, which sets the one timestamp forever. A skipped player has no way back.

**Fix (one model, per-step state, gentle gate):**
- **BE, migration 0010 (M):** forward-only. Add `profiles.setup jsonb not null default '{}'` with per-step keys
  (`identity`, `avatar`, `platforms`, `games`, `steam`, `follows`, `card_revealed`), each `{done_at, skipped_at}`. Keep `onboarded_at` for compat.
  SQL function `profile_completeness(p uuid) returns table(step text, done bool)` computed from **real data**, not only flags:
  avatar = `avatar_url is not null`, identity = display_name differs from username and G TOKEN was confirmed, games = rows in `profile_games`, steam = `steam_id64 is not null`, follows = at least 3 rows in `follows`.
  RPC `mark_setup_step(step text, action text)` (security definer, own row only, whitelisted steps). Do **not** reset `onboarded_at`; instead every profile simply has an incomplete score until data exists.
- **FE, gate (S):** move the check from two pages into one place. Not `src/proxy.ts` (it must stay a cheap cookie and claims check; a DB read per request on every asset path hurts TTFB).
  Use the root layout path already forwarded as `x-gg-path` (`AccountGate` in `src/components/AccountGate.tsx` already reads the profile row): extend that one query with `onboarded_at, setup` and
  redirect to `/onboarding` only for **new** players (`onboarded_at is null`) on any app path except `/onboarding`, `/settings`, legal and auth. One query, no extra round trip.
- **FE, new flow (L):** `/onboarding` becomes 5 steps: (1) Your G TOKEN + display name (uses the existing 3-month change rule, `0006` token trigger), (2) avatar upload (reuse `src/app/settings/ProfileForm.tsx` upload action, 3 MB limit in `next.config.ts`),
  (3) platforms + games (existing), (4) Link Steam (optional, existing `SteamLink.tsx`), (5) **player card reveal**: holo card with score ring, rank, Skilled / Persistent label, then follow suggestions. Every step skippable on its own.
- **FE, "Finish your card" for existing players (M):** a card in the feed hero and on own profile `/u/[me]` showing completeness (e.g. "3 of 6"), each missing step a deep link `/onboarding?step=avatar`.
  Dismissable per step (stored in `setup.*.skipped_at`), comes back after 7 days if still missing. This is how the founders' own accounts get the new flow.
- Risks: G TOKEN change is limited by the DB trigger, so step 1 must explain "you can change it for 3 months"; the backfill must not move anyone into a forced redirect (only the soft card).

## 2. Perceived performance: why it feels slow and flat

| Finding | Evidence | Fix | Owner | Effort |
|---|---|---|---|---|
| **No `loading.tsx` anywhere** in `src/app` (0 files) and no `<Suspense>`. Every navigation shows the old page until the whole server render ends. | `find src -name loading.tsx` = none | Add `loading.tsx` with branded skeletons for `/feed`, `/u/[username]`, `/gps`, `/match`, `/search`, `/pings`, `/locker`. Next docs: `app/api-reference/file-conventions/loading.md`. | `fe-design-system`, `fe-performance` | M |
| **Header blocks every page**: `src/components/Header.tsx:34-40` runs `getPings()` (`src/lib/data.ts:65`, 2 sequential rounds, up to 6 queries, 200 posts) on every navigation just to show a count. | Header in `src/app/layout.tsx` | Wrap the pings badge and drops badge in `<Suspense>` (stream in), and replace with a cheap count (see section 4: `pings_seen_at`). | `fe-tech-lead`, `be-realtime-notifications` | S |
| **Feed waterfall**: `src/app/feed/page.tsx` does getUserId, then needsOnboarding, then follows, then a 8-query `Promise.all`, then `hydratePosts`, then top-5 profiles, then `getNextPicks` (6 sequential rounds). | lines 24-56 | Fold onboarding into the layout query, run follows inside the batch, move picks/top players/ON AIR rail into separately suspended server components so the post list paints first. | `fe-feed`, `be-feed-ranking` | M |
| **Onboarding loads up to 15k rows** (`follows`, `profile_games`, `profile_platforms`, `limit(5000)` each) and ranks in JS. | `src/app/onboarding/page.tsx:18-28` | SQL function `suggest_follows(target, games[], lim)` (section 3). | `be-feed-ranking` | S |
| **No `next/image`**: 9 raw `<img>` (PostCard, Avatar, GpPlayer poster, StoryViewer, profile grid). Full-size Supabase files on phones, no blur placeholder. `images.remotePatterns` is already set in `next.config.ts`. | `grep "<img" src` | `next/image` with `sizes` for PostCard, profile grid, Avatar; fixed sizes for avatars (40/96 px). Keep `<img>` for blob previews in Create. | `fe-performance` | M |
| **Video start**: `src/components/GpPlayer.tsx` sets no `preload`; `onTimeUpdate` calls `setProgress` about 4 times a second (re-render per tick). | lines 30-40 | `preload="metadata"` + poster always, `preload="auto"` only for the next GP in view; progress bar via CSS var on a ref, not state. | `fe-gps-player` | S |
| **Optimistic UI is partial**: only `LikeButton` and `FollowButton` use `useOptimistic`. `AllyButton`, `LockerButtons`, comments and post creation wait for the server. | `grep useOptimistic src` | Extend `useOptimistic` to Ally, comments, equip in Locker; optimistic post insert at top of feed after Create. | `fe-feed`, `fe-pings` | M |
| **Pending link feedback**: no `useLinkStatus` on nav items. | Next docs `functions/use-link-status.md` | Bottom nav and header links show a shimmer while pending. | `fe-design-system` | S |

Budget (`fe-performance`, measured on the Vercel preview, Moto G Power profile): LCP under 2.5 s on `/feed`, INP under 200 ms, first skeleton under 300 ms after tap.

## 3. Personalisation the data team can ship now (existing tables only)

All inputs exist today: `skill_scores` (overall + per game, percentile, `player_type`), `next_game_picks`, `match_rivals`, `match_teammates`, `game_experts` (`0008_skill_score_data.sql`), `profile_games`, `follows`, `post_likes`, `post_feed`.
Model card rule applies: score is shown as "your GG score", never a research claim (`skill-score-model-card.md` section 8).

1. **Player card reveal at the end of setup** (`skill-score-scientist`, S): if Steam linked, run `refresh_skill_scores()` for that player only (new `refresh_skill_score(p uuid)` wrapper) and reveal score, percentile, Skilled / Persistent label.
   With no Steam data show an honest "Unranked: link Steam or play 60 min" state, not a zero. Risk: cold start, 1 to 3 games give a score shrunk to 500 (prior worth 3 players); copy must say "provisional".
2. **"For you" feed tab** (`recsys-scientist` + `be-feed-ranking`, M): SQL function `feed_for_you(target, lim)` over `post_feed`:
   `score = recency decay (half-life 24 h) + 1.0 if game_id in my profile_games + 0.6 if author followed + 0.3 * log(1+gg) + 0.4 if author in match_rivals/teammates`.
   Default tab for new players. Today `/feed` "all" is pure `created_at desc` (`src/app/feed/page.tsx:31`). Offline check: hit rate on last 7 days of `post_likes`. A/B by `experimentation-scientist` once traffic allows.
3. **Follow suggestions by game overlap** (`recsys-scientist`, S): `suggest_follows(target, games, lim)` = shared games (Jaccard) + same platform + followers count + teammates fit; replaces the JS ranking in onboarding.
4. **Personal hero in feed** (`fe-feed`, S, data ready): "You moved up 4 places in Valorant", "Next game pick: X (92 % fit)", "3 rivals online / ON AIR". Uses `getPlayerGameScores`, `getNextPicks` (`src/lib/skill.ts`).
   Rank delta needs the previous score: `skill_scores` keeps history by `computed_at`, so delta = latest minus previous row. No new table.
5. **Empty states that point somewhere** (`product-analyst` defines events, S): "No GP's yet from your games: follow 3 players who play Apex" instead of blank lists.
- Metrics (`product-analyst`): setup completion per step, D1/D7 return, first gg given within 24 h, share of feed views from "For you". Events table is a separate ticket (none exists; do not add third-party analytics without `privacy-counsel`).

## 4. Realtime and motion (feasibility)

- **Supabase Realtime: feasible, M to L.** Not used anywhere today (`grep postgres_changes src` = none). Free tier: 200 concurrent connections, enough for class demo scale.
  - **Pings live badge (M):** add `post_likes`, `comments`, `follows`, `allies` to `supabase_realtime` publication (migration). RLS applies to Postgres Changes, but `post_likes` rows are about **my posts**, not mine, so a client filter `post_id=in.(...)` is clumsy.
    Better: a `pings` table filled by triggers (`recipient_id, kind, actor_id, post_id, created_at, seen_at`), RLS `recipient_id = auth.uid()`, one channel per player. It also gives a real unread count (today `fresh` = "today's pings", `Header.tsx:41`, not unread). `be-realtime-notifications`, L including backfill.
  - **gg counters (S):** Broadcast channel per post on the post page and GP player only (not per feed card: too many channels). Count + small "+1" burst.
  - **ON AIR (S):** Postgres Changes on `profiles` filtered to `on_air_since` changes is noisy (every profile update). Use Broadcast from the `GoLiveForm` server action (`src/app/onair/`), the feed rail subscribes to `onair`.
  - Risk: leaks via publication if a table without strict RLS is added; `appsec-lead` reviews the migration. Clean up channels on unmount (mobile battery).
- **View Transitions: supported in this repo now.** Next docs `app/guides/view-transitions.md`: "work in the App Router with no configuration", React 19.3 `<ViewTransition>` and `addTransitionType`; `<Link transitionTypes={[...]}>` since 16.2 (`api-reference/components/link.md:508`). We run Next 16.5.0 and React 19.3.1.
  Plan (`fe-tech-lead`, M): shared-element morph avatar -> profile header and GP thumbnail -> player; Suspense skeleton -> content crossfade; directional slide for bottom-nav tabs; feed tab crossfade. Unsupported browsers just skip the animation.
  Respect `prefers-reduced-motion` in `src/app/globals.css`. Existing motion (`reveal` class, `DropReveal.tsx`, `PointerFx`) stays.
- **Micro-motion (S):** score ring count-up on reveal, gg button burst, drop progress bar fill. CSS only, no new dependency.

## 5. Mobile and PWA feel (`mobile-lead`)

| Item | Today | Proposal | Effort |
|---|---|---|---|
| Service worker | none (`grep serviceWorker src` = none); manifest exists (`src/app/manifest.ts`, `start_url /feed`, `standalone`) | Minimal hand-written SW (`public/sw.js`): app-shell cache + offline page; no next-pwa dependency. Android install needs it. | M |
| Install prompt | none (`beforeinstallprompt` unused) | After setup step 5 or the 2nd visit: "Add GG to your home screen" sheet; iOS shows Share > Add to Home Screen instructions. | S |
| Haptics-like feedback | none | `navigator.vibrate(10)` on gg, follow, drop reveal (Android only; iOS ignores it), plus a visual scale-pop as the iOS fallback. Off when reduced motion. | S |
| Gestures | StoryViewer has tap zones | Swipe left/right between stories and feed tabs, swipe-down to close story/GP, pull-to-refresh on feed (`router.refresh()`). Pointer events, no library. | M |
| Safe areas | `viewportFit: cover` set in `layout.tsx` | Audit bottom nav padding with `env(safe-area-inset-bottom)` on iPhone 14 (`qa-mobile`). | S |
| Push | none | Web Push after Pings table exists (iOS 16.4+ installed PWA only). Phase 2. | L |

## 6. Testability (`qa-lead`)

- **Prerequisite, CI Supabase (M, `platform-lead` + `qa-e2e-web`):** today CI uses a dummy URL (`.github/workflows/ci.yml`: "No real Supabase project is contacted"), so the 46 tests cover only public pages (gate Q-1 in `gates.md`).
  Add a job: `supabase/setup-cli` -> `supabase start` -> migrations 0001-0010 + `seed_demo.sql` -> `next build && next start` -> Playwright with seeded users. Fixtures: `new_player` (onboarded_at null), `legacy_player` (backfilled, no avatar), `full_player`.
- Per change:
  - Setup: e2e `new_player` deep link `/gps` -> redirected to `/onboarding`; each step skippable; DB check `setup` jsonb and `profile_completeness` after each step; `legacy_player` sees "Finish your card", never forced. `qa-api-db`: RPC rejects unknown steps and other users' rows.
  - Skeletons and Suspense: Playwright with network throttling, assert skeleton visible before content; `qa-performance` Lighthouse CI budgets on preview (LCP, INP, CLS under 0.1).
  - Personalisation: SQL unit tests (pgTAP or plain SQL asserts in CI) for `feed_for_you` and `suggest_follows` on the seed: a post in my game ranks above an equal post outside it.
  - Realtime: two browser contexts; context B gives gg, context A badge updates within 3 s without reload. Channel count returns to 0 after navigation.
  - View Transitions and motion: visual snapshots with animations disabled; reduced-motion run asserts no animation (`qa-visual-a11y`). Safari manual pass by `qa-exploratory`.
  - PWA: Lighthouse installability check; `qa-mobile` manual install on Android and iPhone.

## 7. Order, effort and risks

| # | Package | Teams | Effort | Depends on |
|---|---|---|---|---|
| 1 | Migration 0010 setup state + completeness + gate in AccountGate | BE, FE | M | none |
| 2 | New 5-step onboarding + player card reveal + "Finish your card" | FE, DS, design | L | 1 |
| 3 | loading.tsx skeletons, Suspense header and feed, video preload, next/image | FE perf | M | none (parallel) |
| 4 | "For you" feed, suggest_follows, personal hero | DS, BE | M | 1 for games data |
| 5 | View Transitions + micro-motion | FE | M | 3 |
| 6 | Pings table + Realtime badge, gg counter, ON AIR broadcast | BE, FE, AppSec | L | none |
| 7 | Service worker, install prompt, gestures, haptics | Mobile | M | 2 for install moment |
| 8 | CI Supabase + e2e per package | Platform, QA | M | first, in parallel with 1 |

**Top risks:** (a) the forced redirect hitting legacy players by mistake: only `onboarded_at is null` is forced, all others get the soft card; (b) cold-start scores look bad (500 / provisional): copy approved by `pm-skill-score` and `chief-data-officer`;
(c) Realtime free tier limits and RLS leaks via publication: `appsec-lead` gate; (d) View Transitions in Safari behave differently: progressive only; (e) no analytics events yet, so "better UX" cannot be measured until `product-analyst` defines events with `privacy-counsel`.
Suggested first sprint: 8, 1, 3 in parallel (about 1 week), then 2 + 4, then 5, 6, 7.
