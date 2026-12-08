# Handoff: UX uplift Phase 1 "Who I am" (Player Setup) from SETUP squad to qa-lead, appsec-lead, design-director

Squad: `pm-onboarding` (lead), `ux-designer-profile`, `motion-designer`, `fe-profile`, `fe-auth-landing`,
`be-schema-migrations`, `be-auth-identity`, `skill-score-scientist`, `age-compliance-counsel`.
Inputs: proposal-design.md §2 (the 7 steps), proposal-data-eng.md §1, proposal-guardrails.md §1, proposal-product-growth.md §3 and §8,
founder decisions 08/12/2026 (a) Provisional score without Steam, (b) existing accounts are not forced, (c) one gate for every app path.

- **Status:** done (local). Branch `p1/setup`, not pushed.
- **What I did:**
  - Migration `0010_player_setup.sql` (applied to the local Supabase): private age + terms table, per-step setup state with the gate flag
    (existing accounts backfilled as not forced), one free G TOKEN claim, completeness from real data, mark / skip / dismiss RPC,
    Provisional score stored apart from `skill_scores`, idempotent Welcome drop, `suggest_follows`, new `handle_new_user`.
  - Sign-up is now email + password + birth month/year + one Terms/Guidelines/Privacy checkbox. Under 13 gets a kind stop screen,
    nothing is stored, and a one-day cookie blocks a retry with another year (also refused in the database).
  - `/setup`: the 7 steps with a live holo card (desktop split, mobile pinned top 40%), Rotation strip, every step skippable,
    reveal with flip, Welcome drop, SHARE CARD (PNG via canvas, native share sheet on phones) and ENTER GG. `/onboarding` redirects to `/setup`.
  - Gate in `AccountGate` (server redirect on full loads) + `SetupGuard` (client, for in-app navigation). "Finish your card · n of 6"
    on the feed hero and own profile, each missing step deep-links to `/setup?step=…`, dismissable per step for 7 days.
  - Password reset: "Forgot password?" on /login → `/login/forgot` → Supabase email → `/auth/confirm` → `/auth/new-password`.
- **Where it is:**
  - DB: `supabase/migrations/0010_player_setup.sql`
  - Setup: `src/app/setup/` (`page.tsx`, `SetupFlow.tsx`, `LiveCard.tsx`, `ShareCard.tsx`, `actions.ts`, `setup.css`)
  - Shared: `src/lib/setup.ts`, `src/lib/setup-server.ts`, `src/lib/avatar-marks.ts` (12 marks, `avatarMarkSvg(id)`, `avatarMarkDataUri(id)`, ids `m01`..`m12`)
  - Gate and card: `src/components/AccountGate.tsx`, `src/components/SetupGuard.tsx`, `src/components/FinishCard.tsx`
  - Auth: `src/app/actions.ts` (`signUp`, `requestPasswordReset`, `setNewPassword`), `src/app/signup/*`, `src/app/login/LoginForm.tsx`,
    `src/app/login/forgot/*`, `src/app/auth/new-password/*`, `src/app/auth/confirm/route.ts`
  - Small edits: `src/app/feed/page.tsx` (old redirect removed, FinishCard added), `src/app/u/[username]/page.tsx` (FinishCard, banner uses `main_game_id`),
    `src/lib/onboarding.ts` (deprecated no-op), `src/app/onboarding/page.tsx` (redirect), `tests/e2e/public-pages.spec.ts` (new signup fields + reset link test)
- **How I checked it:**
  - `npm run lint`, `npm run typecheck`, `npx next build` pass. `npx playwright test` against `next start` on :3301: 48/48 pass.
  - SQL as an authenticated user: progress rows, `suggest_follows` with deltas, token status (`mine`/`reserved`/`taken`/`ok`),
    Provisional placement (588 for 200-500 h + high ranks), `reveal_card` twice (granted once, second call `newly_granted = false`),
    RLS shows only the own `profile_setup` / `profile_private` row, `setup_progress(other user)` raises `not allowed`.
  - Real browser (Playwright Chromium) against the local Supabase, BRAND-NEW accounts, screenshots in `.screens/` (not committed):
    - Desktop 1440x900 (`desktop-01..13`): sign-up → deep link `/gps` redirected to `/setup?next=%2Fgps` → reserved G TOKEN shown → claim →
      mark → 3 platforms pop onto the Rotation → 3 games + Make main → Steam link (503 locally, friendly error) → self-placement →
      score count-up "Provisional · beta" → squad with deltas, 3 preselected → reveal + Welcome Cap → PNG downloaded (`desktop-12-share-card.png`) → ENTER GG lands on `/gps`, `/match` no longer gated.
    - Same flow with `prefers-reduced-motion: reduce` (`desktop-rm-*`): static frames, score shown at once.
    - iPhone 14 (`mobile-01..13`): skip-heavy path (claim, mark, platforms, then skip games, rank, squad) still ends on the reveal.
    - Existing account (made pre-setup style, `required = false`): logs in to `/match` without a redirect, sees "Finish your card · 2 of 6" on feed and profile
      (`*-20`, `*-21`), deep link opens `/setup?step=avatar` with "Exit setup" (`desktop-22`), dismiss hides a step.
    - Account created through the auth API without a birth date: asked for month/year + terms first (`desktop-23`).
    - Under 13 (`mobile-24`): stop screen, still shown after reload.
    - Password reset: request form (`desktop-25`); local SMTP is not running ("Error sending recovery email" from GoTrue), so the link was made with
      the admin `generate_link` API: `/auth/confirm?token_hash…&type=recovery` → new password (`desktop-26`) → mismatch error → saved → login with the new password works;
      reusing the link lands on `/login/forgot?expired=1` (`desktop-27`).
- **What the next owner needs to know:**
  - **Gate rule:** forced only when `profile_setup.required and completed_at is null`. 0010 sets `required = false` for every profile that existed
    when it ran (founders, demo, QA accounts). New sign-ups get `required = true` from `handle_new_user`. The card reveal ends the gate.
    Open paths during setup: `/setup /onboarding /settings /privacy /terms /guidelines /help /auth /login /signup /api` (`src/lib/setup.ts`).
    No DB read was added to `proxy.ts`. A suspended/banned new player sees the blocked screen, not setup.
  - **Privacy:** birth month/year and terms acceptance live in `profile_private` (own row + admins only), never on `profiles`.
    New accounts get a neutral G TOKEN `player123456` (the old trigger used the email prefix, which made part of the email public).
    Setup suggests a token from the email name to the player only.
  - **G TOKEN:** one free claim in setup (`claim_g_token`, `token_claimed_at` null → set; the guard trigger lets that one through without
    counting a change). After it the existing rule applies (first change 3 months after sign-up, then every 2 years) and the copy says so with the date.
    Existing accounts are backfilled as claimed, so they get no free change. Reserved words in `reserved_tokens` (admin-editable) + banned words block a claim.
  - **Provisional score (`skill-score-scientist`):** `provisional_scores`, model `provisional-0`: c = 0.7·peak/4 + 0.3·hours/4, score = 500 + 0.5·(1000c − 500) → 250..750,
    type = Skilled if peak band ≥ hours band. No percentile. It is never written to `skill_scores`, not read by `refresh_skill_scores`, ranks or research exports.
    `provisional_card(target)` exposes only the score to other players. `research-methodologist` should sign the wording "Provisional · beta".
  - **Welcome drop:** cosmetic "Welcome Cap" (frame, epic, `active = false` so `roll_drop` can never hand it out), granted by `reveal_card()` with
    `player_cosmetics.source = 'setup'`, equipped only if no frame is equipped. Existing players who finish via "Finish your card" also reach the reveal and get it once.
    The Locker does not show the "setup reward" label yet (`pm-drops-cosmetics` / `fe-locker`: read `player_cosmetics.source`).
  - **Avatar marks / LOOK squad:** a picked mark is rendered to a 256 px PNG and uploaded to the `avatars` bucket (S-07 guard satisfied), so every `Avatar`
    shows it without changes; `profiles.avatar_mark` records which one. `Avatar.tsx` was not edited. For a no-avatar fallback the LOOK squad can import
    `avatarMarkDataUri` from `src/lib/avatar-marks.ts` (setup's live card already does this via `fallbackMark(token)`).
  - **Dock/header during setup:** hidden by `setup.css` (`body:has([data-gg-setup]) :is(header, nav)`), and setup renders as a fixed full-screen layer, so no
    shared layout or Dock file changed. If the LOOK squad ships a data-attribute mechanism, swap the selector.
  - **Youth safety:** `suggest_follows` only pairs minors with minors and adults with adults (unknown age = adult). EEA consent-age (16) parent notice,
    minors' private-by-default Steam stats and the "House rules" cards from guardrails §1 are NOT built (Phase 2, `age-compliance-counsel` / `youth-safety-specialist`).
  - **Settings** still calls `needsOnboarding` (now a no-op) so the LOOK squad's settings restyle does not conflict; remove the call when convenient.
  - **Email templates:** for production, set the Supabase recovery and confirm templates to
    `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/auth/new-password` (and `type=signup`/`email` with `next=/setup`),
    and add the site URL to the auth redirect allow list. `/auth/confirm` accepts both `code` and `token_hash`. It now builds the redirect from the Host header
    (Next's `nextUrl.origin` was the bind address, so cookies were set on another host).
  - Steam is not configured locally (`STEAM_API_KEY` unset), so the Steam branch was only tested to its friendly error; the scan animation, "Found N h in …" lines
    and the real count-up path need one run on a preview with the key.
  - Not done: sound on cap pop (off by default anyway), analytics events per step (needs `product-analyst` + `privacy-counsel`), OG image route (PNG download used instead).
  - Local test accounts left in the local DB: `setup.desktop.*`, `setup.mobile.*`, `legacy.*`, `bypass.*`, `dbg.*` @example.com.
- **Gates still needed:** QA (`qa-lead`), Security (`appsec-lead`: new SECURITY DEFINER RPCs, `profile_private`, avatar upload path, reset flow),
  Privacy and legal (`privacy-counsel`, `age-compliance-counsel`: birth data, terms versioning, under-13 cookie), Data validity (`research-methodologist`: Provisional score),
  Brand (`brand-guardian`), Accessibility (`qa-visual-a11y`), **Experience** (`design-director` + `ux-researcher`: run as a brand-new empty account), Support readiness.
