# Release gates: Finish GG end to end (W8)

- **Run by:** `qa-lead` (Efrat Sela, supervisor) with `qa-e2e-web`, `qa-e2e-admin`, `qa-exploratory`, `qa-mobile`, `qa-visual-a11y`; brand gate by `brand-guardian` (Gali Ben-Ami)
- **Date:** 08/12/2026 · **Branch:** `claude/project-thread-gqnbiv` (W1-W7 merged)
- **Environment:** local Supabase (migrations 0001-0009 + `supabase/seed_demo.sql`), `next build && next start -p 3200`,
  Playwright Chromium. Desktop 1440x900 (deviceScaleFactor 2) and iPhone 14 device emulation. No `STEAM_API_KEY` (on purpose, to test the graceful error).
- **Screenshots:** 79 files in `/mnt/project-files/gg-social/task1-screens/` (`desktop-*.png`, `mobile-*.png`).

## Gate summary

| Gate | Owner | Result | Evidence | Open tickets (owning team) |
|---|---|---|---|---|
| QA | `qa-lead` | **PASS WITH CONDITIONS** | Every player and admin flow below passed in a real browser against a live local Supabase, with DB checks after each step. 4 blocking or visible bugs fixed in this run (see "Bugs fixed"). `npm run lint` clean, `npm run typecheck` clean, `npx next build` passes, `npm run test:e2e` (BASE_URL=:3200, `--trace off`): **46/46 passed** (desktop + Pixel 7). 0 console errors on the mobile pass. | Q-1 automate signed-in flows in e2e (needs a CI Supabase) `qa-e2e-web`, `qa-e2e-admin`; Q-2 Steam link + sync with a real key on the hosted project `be-steam-integration`; Q-3 rerun this pass on the Vercel preview with hosted Supabase `qa-lead` |
| Security | `appsec-lead` | **PASS WITH CONDITIONS** (copied from `security-review.md`) | "Every High and Medium finding is fixed; S-02's browser-measured clip length is an accepted residual (be-media-pipeline ticket)." Confirmed in this run: `/control` returns 404 for a signed-in non-admin, passcode lock works, suspended player is blocked server-side (create page and RLS), forced G TOKEN change refused by the DB trigger. | Conditions before go-live: apply 0009 on the hosted project, set `CRON_SECRET` and `SUPABASE_SECRET_KEY` on Vercel (S-08 cleanup), S-20 hosted auth settings `platform-lead`. Deferred Lows: S-13 `be-admin-api`, S-18 `abuse-fraud-engineer`, S-19 `head-of-trust-safety`. S-02 server probe `be-media-pipeline` |
| Brand | `brand-guardian` | **PASS WITH CONDITIONS** | Logo is the SVG everywhere in the header and auth shells (`src/components/Logo.tsx`). Palette in code: Void, Surface, Line, Frost, Muted, Cyan, Pink, purple grid plus the in-app extensions the founders allowed on 07/12/2026 (glow, gradients, Volt `#C8FF2E` legendary). Cosmetics set and the drop reveal reviewed on desktop and mobile: on brand (cap patch, cut corners, rarity tags). No "arena HUD" patterns. | B-1 "GG" typed as text in UI labels and copy ("GG SCORE", "New on GG", "GG RECEIVED"): founders or `chief-design-officer` decide if product labels are an allowed exception, otherwise swap to the logo or "score" `ux-writer`, `fe-design-system`; B-2 pink gradient CTAs (landing "Create your player card", Sign up, Reply, Follow) while STANDARDS says primary buttons are Frost `ui-lead`; B-3 `/settings` heading "Your player card" uses an italic style that no other page uses `fe-profile` |
| Accessibility | `qa-visual-a11y` | **PASS WITH CONDITIONS** | 12 signed-in screens scanned: 0 `img` without `alt`, 0 unlabeled buttons, links or fields. Keyboard: 25 tab stops on /feed, all with a visible focus ring (`:focus-visible` in `globals.css`). Reduced motion (`reducedMotion: 'reduce'`): 0 running infinite animations; `prefers-reduced-motion` blocks in `globals.css` and `cosmetics.css`. Contrast (WCAG): Frost/Void 18.1, Muted/Void 8.2, Muted/Surface 7.2, Cyan/Void 13.2, Pink/Void 5.7, Void on Frost button 18.1. Dialogs (report, drop reveal, story viewer) have `role=dialog`/`aria-modal` and labels. POST images had `alt=""`: fixed. | A-1 Frost text on GG Pink buttons is **3.17:1** (fails AA for text under 18.66 px bold): darken the pink fill behind text or use Void text `fe-design-system`; A-2 the drop reveal cap shakes until opened (fine under reduced motion, but no pause control otherwise) `fe-profile`; A-3 user-written alt text for POST images (now auto "Image from {name}: {caption}") `pm-gps` / `fe-create-upload` |
| Data validity | `research-methodologist` | **PASS WITH CONDITIONS** (copied from `skill-score-model-card.md` section 8-9) | "Sign-off for in-app display and the class demo. Sign-off for research claims withheld until the required changes below are done and the test-split result exists." Trail: "Display and demo: pass. Research claims: pending items 1 to 5." Seen in app: score ring 737, Top 3.3%, Skilled label, per-game scores, "How the GG score works", Ranks per game, Match, Next game pick. | Research items 1-5 (circularity, leakage, sample size, pre-registration, no demo rows) before any Ruppin report, deck or poster number `skill-score-validator`, `academic-liaison` |
| Privacy and legal | `privacy-counsel` | **PASS WITH CONDITIONS** (OK for the class demo and internal testing, **not** for the closed beta until the conditions close) | `/privacy`, `/terms`, `/help`, `/guidelines` render for logged-out visitors on desktop and mobile (e2e + screenshots); privacy covers Steam data, age and deletion (e2e). Reporter identity stays admin-only (the dialog says "The player is not told who reported"; /control shows the reporter only to admins). Suspension reason is shown only to the player (0009 `profile_moderation`). Steam "Unlink and delete" exists. | L-1 lawyer review of the drafts (still marked "Draft pending legal review"), Hebrew versions `general-counsel`, `terms-policies-counsel`; L-2 contact placeholders in `src/lib/contact.ts` and `APPEALS_EMAIL = appeals@gg.example` in `src/lib/policy.ts` (the blocked screen shows it): founders choose the inbox, then `be-admin-api` unifies both constants; L-3 promised account deletion has no button (email only) `be-auth-identity`; L-4 `post_views` makes "who saw my story" readable by any signed-in player: confirm or restrict `privacy-counsel`, `be-rls`; L-5 Steam Web API terms check on displaying derived data `privacy-counsel` |
| T&S readiness | `head-of-trust-safety` | **PASS WITH CONDITIONS** | Report works on profile, POST, GP, comment, story (added in this run), Ask question and answer (0009 target types). Reports land in /control Flags with category, note and reporter. Banned word added in /control Words, then a POST with it created an `auto` flag; the player stayed active (no auto-suspension, as decided). Suspend (reason + 7 days) showed the blocked screen with reason, end date and appeals text; create was blocked; unsuspend restored access. PRO request then approval with a note. Drop settings change. Every action is in the Audit tab and `moderation_actions` with details. | T-1 `warn` action and warning Ping (ops plan records warns as resolved flags meanwhile) `be-moderation-service`, `pm-pings-social`; T-2 banned player's profile page is still reachable `policy-lead`; T-3 soft-delete of content under review (S-19) `be-moderation-service`; T-4 on-call rota and S1 hide-first rule before campus launch `tns-ops-analyst` |
| Support readiness | `head-of-customer-success` | **PASS WITH CONDITIONS** | `readiness/support-playbook.md` (channels, SLAs, 15 macros, escalation, appeals), `readiness/tns-operations.md`, `readiness/lifecycle-messages.md`, `readiness/readiness-summary.md` signed by `coo`. Help center (`/help`) matches the app as tested: G TOKEN rule (3 months then 2 years, also shown in Settings), GP's 60 s (rejection copy verified), stories 24 h, drops every 25 gg (verified, reveal works), Report, PRO request, suspensions and appeals. | S-1 support inbox and domain (founder decision 3 in readiness-summary) `head-of-customer-success`; S-2 no password reset flow, help sends players to support `be-auth-identity`; S-3 help copy must follow the drop interval if admins change `gg_per_drop` (Locker and Pings already read it live) `help-center-writer` |

**Release decision (qa-lead):** no gate is FAIL. The build is ready for the class demo and internal testing on a Vercel preview.
Before the closed beta, close the go-live conditions: Security (0009 hosted, `CRON_SECRET`, `SUPABASE_SECRET_KEY`, S-20), Privacy L-1/L-2/L-3, Support S-1, Accessibility A-1, and Q-3.

## Flows tested (player `qa_player`, second player `qa_friend` made admin via `public.admins`)

| Flow | Result | Notes |
|---|---|---|
| Sign up | Pass | No email confirmation locally; lands on /onboarding |
| Onboarding (platforms, games, suggested players, Next/Finish, Skip) | Pass | `onboarded_at` set, 2 platforms, 3 follows saved |
| Feed, stories ring, right rail (Next game pick, Match, Ask, Top players) | Pass | |
| Create POST with image | Pass | Stored at `media/<uid>/post/<uuid>.jpg`, rendered on /post/1 |
| GP upload 10 s (ffmpeg clip) | Pass | `duration_s = 10.00`, cover frame and game tag saved |
| GP upload 75 s | Pass (rejected) | "This clip is 1:15. GP's can be 60 seconds max. Trim it and try again." |
| Story create + viewer | Pass | Progress bar, close, arrows, auto-advance to feed after 5 s, `post_views` written, owner bar with "1 seen" |
| gg + comment | Pass | gg count, replies, Pings entries |
| Follow + ALLY request + accept | Pass | `allies` row `accepted` |
| Pings | Pass | ALLY request card, gg, reply, follow, next drop progress |
| Find (players, games) + Ranks (overall + per game) | Pass | 30 ranked demo players, podium |
| Profile with score badge and cosmetics | Pass after fix | Score 737 / Top 3.3% / Skilled; equipped badge shows |
| /locker drop reveal + equip | Pass | 25 then 50 gg given via SQL: two drops, "1 of 2 / Next drop / Done", equip saved to `profile_loadout`, "New drop" pill clears after Done |
| /match, /ask (ask question, answer form) | Pass | Question 7 created |
| Settings: G TOKEN rule | Pass | Locked until 8 Mar 2027; forced change refused server-side |
| Settings: PRO request | Pass | `verification_requests` pending |
| Settings: Steam link without key | Pass after fix | HTTP 503 shown as a polite alert |
| Report (profile, story) | Pass after fix | Flags created |
| /control as admin: passcode, Overview, Flags, PRO approve, Players suspend → blocked screen → unsuspend, Drops, Audit, Words | Pass | All audited |
| /control as signed-in non-admin | Pass | 404 |
| Public /privacy /terms /help /guidelines (logged out) | Pass | 200 desktop and mobile |

## Bugs fixed in this run (small, targeted)

1. **Story viewer had no Report button** (W3 asked W1 for it; T&S gap). `StoryViewer.tsx` now shows Report for other players' stories. `ReportButton` gained an optional `onOpenChange` so the viewer pauses (no auto-advance, Esc and arrows ignored) while the dialog is open.
2. **Steam error exposed server config to players** ("STEAM_API_KEY is missing"). `api/steam/guard.ts` now returns "Steam linking is not switched on yet. Try again later." and logs the missing key on the server only.
3. **Profile name truncated** to "OR..." on desktop 1440 and "QA PL..." on iPhone 14, because the Follow/ALLY/Report buttons shared its row. `u/[username]/page.tsx`: the name block gets a minimum width so the actions wrap below, and long names wrap to two lines instead of being cut.
4. **POST images had empty alt text.** `PostCard.tsx` now uses "Image from {display name}: {caption}".

## Not tested
- Steam link and sync with a real `STEAM_API_KEY` (Q-2).
- Email confirmation and hosted auth settings (local config disables confirmation).
- The media cleanup cron against real storage (needs `CRON_SECRET`).
- ON AIR live start/stop (page renders; not in this ticket's flow list).

---
Signed: `qa-lead` (Efrat Sela), `brand-guardian` (Gali Ben-Ami) · 08/12/2026 · next owner: `release-manager`
