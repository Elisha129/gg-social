# Handoff: W4 (skill score, Steam link, next game pick, rivals and teammates, Ask an Expert) from chief-data-officer (via ds-lead and be-eng-manager) to release gates and W5

- **Status:** done (code and SQL). Browser screenshots against a live Supabase are still open (see below).
- **What I did:** Built skill score v1 in Postgres (rarity-weighted achievements, completion and consistency, normalised per game,
  hours kept apart as persistence, Skilled vs Persistent from the residual of skill on hours) with a model card the
  research-methodologist reviewed. Added Steam linking in settings with server route handlers, a 30-player demo seed,
  score breakdown on the profile, per-game Ranks in Find, Next game pick (profile and feed rail), `/match` (rivals and
  teammates with Follow and ALLY) and `/ask` (Ask an Expert, experts highlighted).
- **Where it is:** branch `task1/w4`.
  - SQL: `supabase/migrations/0008_skill_score_data.sql`, `supabase/seed_demo.sql`
  - Model card + methodologist review: `org/tasks/2026-12-08-finish-gg/skill-score-model-card.md`
  - Steam: `src/lib/steam.ts`, `src/lib/supabase/admin.ts`, `src/app/api/steam/{guard.ts,link/route.ts,sync/route.ts}`, `src/app/settings/SteamLink.tsx`
  - Score UI: `src/lib/skill.ts`, `src/components/SkillBreakdown.tsx`, `src/components/NextGamePick.tsx`
  - Pages: `src/app/match/page.tsx`, `src/app/ask/{page.tsx,AskForm.tsx,actions.ts,[id]/page.tsx}`
  - Small additive edits to shared files: `src/app/settings/page.tsx` (+2 lines), `src/app/u/[username]/page.tsx` (+12),
    `src/app/feed/page.tsx` (+3), `src/components/RightRail.tsx` (optional `picks` prop, Match/Ask links), `src/app/search/page.tsx`
    (Ranks by game chips, Match/Ask cards), `.env.example` (STEAM_API_KEY, SUPABASE_SECRET_KEY placeholders).
    Not touched: `types.ts`, `data.ts`, `PlayerCard.tsx`, `Dock.tsx`, `ProfileForm.tsx`.
- **How I checked it:**
  - `npx next build` and `npm run lint` pass.
  - Applied 0001 to 0004 + 0008 + seed (twice, to prove re-runs are safe) on a local Postgres 16 with a minimal Supabase auth/storage stub:
    180 score rows (30 overall, 150 per game), 13 Skilled / 17 Persistent, 6 questions / 18 answers. Ran `next_game_picks`,
    `match_rivals`, `match_teammates`, `game_experts` for a seeded player and for an unknown id (empty, no error).
  - RLS checks as `authenticated`: own question insert OK; posting as someone else, writing `skill_scores`, calling
    `refresh_skill_scores()` and writing `profiles.steam_id64` are all refused.
  - Ran `next start` on port 3104 with no Supabase env and no Steam key: `/match`, `/ask`, `/ask/1`, Ranks, `/feed`, `/settings` return 200
    behind the existing SetupNotice; `/api/steam/link` and `/api/steam/sync` return JSON errors ("database is not connected").
  - Not done: end-to-end in a browser with a real Supabase project and Steam key (no Supabase or PostgREST in this sandbox). qa-lead should run it.
- **What the next owner needs to know:**
  - **Env (server only, never commit):** `STEAM_API_KEY` and `SUPABASE_SECRET_KEY` (or `SUPABASE_SERVICE_ROLE_KEY`). Without either, the Steam card
    in settings shows "Steam linking is not switched on for this server yet". Everything else works without them.
  - **Demo:** after migrations, run `supabase/seed_demo.sql` in the SQL editor. Demo rows are marked (`@demo.gg.invalid`, `source = 'demo'`, `DEMO_` achievements)
    and its first block removes them. Demo players cannot sign in.
  - **gg-steam-pull (data-engineer-steam):** after each daily pull, call `select public.refresh_skill_scores();` with the service role.
    Write library rows with `source = 'steam'`.
  - **Rate limits:** one sync per player per 10 minutes (`profiles.steam_synced_at`), one sync at a time per player per instance,
    Steam calls spaced 250 ms apart per instance, achievements fetched for the 30 most played games only, 8 s timeout per call.
  - **Ask an Expert moderation (W3 / head-of-trust-safety):** questions and answers have a `status` column but are **not** auto-flagged for banned words
    and have no Report button, because `moderation_flags.target_type` only allows post/comment/profile. W3 should add `question` and `answer`
    target types and hide/restore in `/control`. Players are limited to 10 questions and 30 answers a day.
  - **Matching safety (pm-matchmaking, youth-safety-specialist):** only active players are suggested, never yourself. There is no age data, so no
    age-based separation yet.
  - **Steam ownership (appsec-lead):** linking by ID or profile link does not prove ownership; one GG account per Steam ID is enforced.
    Recommend Steam OpenID sign-in for v2. Steam routes check same-origin and require login.
  - **Research claim:** the score is approved for display only. The validation in model card section 7 and methodologist items 1 to 5 must be done
    before anything goes into the Ruppin report (skill-score-validator, academic-liaison).
  - **Navigation:** Match and Ask are reachable from Find (all screens) and the feed rail (desktop). Dock was left alone to avoid clashing with W1/W2;
    adding them there is a product call for director-of-product.
- **Data use note for privacy-counsel:**
  - Stored from Steam: Steam ID64, link and sync times, app id and game name, lifetime minutes, last played time, unlocked achievement API names
    with unlock time, achievement display names and global rarity (not personal).
  - Not stored: persona name, avatar, real name, country, friends, inventory, play sessions.
  - Purpose: compute the skill score, ranks, matching, recommendations and experts. Shown publicly: score, percentile, Skilled/Persistent label,
    per-game scores and persistence (all `skill_scores` and Steam tables are publicly readable, as set in 0001).
  - Player control: "Unlink and delete Steam data" in settings deletes their Steam library, achievements and scores right away.
  - The Steam key is used server-side only and never sent to the browser or logged. Needs a line in the privacy policy (W5) and a check
    against the Steam Web API terms on displaying derived data.
- **Gates still needed:** QA (qa-lead), Security (appsec-lead: service-role use, Steam routes, RLS on new tables), Privacy (privacy-counsel: note above),
  Data validity (research-methodologist: signed for display, research pending), T&S readiness (head-of-trust-safety: Ask moderation),
  Brand and Accessibility (brand-guardian, qa-visual-a11y: `/match`, `/ask`, profile breakdown, settings Steam card), Support readiness.
