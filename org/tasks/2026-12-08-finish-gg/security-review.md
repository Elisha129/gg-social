# Security review: GG baseline before the finish-gg release

- **Task:** 2026-12-08-finish-gg, workstream W5
- **Reviewer:** `security-code-reviewer` (Vered Nachum) · **Supervised and gated by:** `appsec-lead` (Gadi Ronen)
- **Date:** 08/12/2026 · **Branch:** `task1/w5`
- **Scope:** RLS and functions in `supabase/migrations/0001`-`0004`, `src/proxy.ts`, `src/app/control/*`,
  server actions in `src/app/actions.ts`, `src/app/auth/confirm/route.ts`, storage buckets and policies, secrets in the repo.
- **Out of scope:** migrations 0005-0008 (written in parallel by W1-W4; each needs its own review at the gate),
  Supabase dashboard settings of the hosted project (not visible from the repo).

## Summary

The base is sound: every table has RLS on, players can only write their own rows, profile columns that matter
(status, PRO tag, Steam link) are protected by column grants, admin functions check `is_admin()` and log to
`moderation_actions`, security definer functions pin `search_path = ''`, `roll_drop` is not callable by players,
and no secret is committed. The main gaps are **integrity of player-supplied post fields** (stories that never
expire, 60 s rule only on trust, any URL as media), **privacy leaks through over-broad read policies**
(gg ledger, GP views, moderation reasons), **forgeable reports**, and an **open redirect** (fixed here in the
email-confirm route, still open in the login action).

| Severity | Count | Fixed in W5 |
|---|---|---|
| High | 2 | 1 (S-01, partly) |
| Medium | 8 | 1 (S-10 headers) |
| Low | 10 | 0 |

**Gate decision (appsec-lead): pass with conditions.** W5's own changes pass. The release gate for the full
finish-gg branch requires S-01 (login part), S-02, S-03 and S-04 to be fixed by their owners, and the 0005-0008
migrations to be reviewed against the checklist at the end.

## Findings

Severity: **High** = exploitable now by any player with real impact; **Medium** = privacy leak, rule bypass or
needs a second condition; **Low** = hardening. Owner = the workstream that owns the code or migration number.

### High

**S-01 Open redirect after login and email confirmation** · High · **W7: Fixed** · Owner: W5 (confirm route, fixed), W2 `be-auth-identity` (actions.ts)
- `safeNext()` in `src/app/actions.ts` and the check in `src/app/auth/confirm/route.ts` accept `next=/\evil.com`:
  it starts with `/` and not `//`, but browsers and `new URL()` read `\` as `/`, so `new URL("/\\evil.com", origin)`
  is `https://evil.com/` (verified with Node). A phishing link `/login?next=/%5Cevil.com` sends a player to a fake
  site right after a real login.
- **Fixed in W5:** new `src/lib/safe-next.ts` (`safeNextPath`) rejects `//`, backslashes and control characters and
  checks the parsed origin; `/auth/confirm` uses it.
- **Open:** `signIn` in `src/app/actions.ts` (owned by another workstream; W5 was told not to edit it). Replace
  `safeNext(form.get("next"))` with `safeNextPath(form.get("next"))`. One-line change.

**S-02 Players control story expiry, GP length and media URLs** · High · **W7: Fixed (duration value: accepted risk)** · Owner: W1 (migration 0005)
- The `posts` insert policy checks only `author_id`, `is_active()` and `status = 'visible'`. A player calling the
  Supabase API directly can set:
  - `expires_at` far in the future: the story never expires (`posts_defaults` only fills it when null), breaking the 24 h rule;
    or `expires_at` on a normal POST.
  - `duration_s = 1` on a 10-minute video: the 60 s check trusts the client value.
  - `media_url` / `thumbnail_url` to any external URL: bypasses the bucket's MIME and size limits, can show
    content that was never uploaded to GG, and lets the linked host log every viewer's IP.
- **Fix:** in a `before insert` trigger force `expires_at := now() + interval '24 hours'` for stories and `null`
  otherwise; require `media_url` and `thumbnail_url` to start with
  `<SUPABASE_URL>/storage/v1/object/public/media/<auth.uid()>/`; verify duration server-side (read the uploaded
  file's metadata in the upload action, or a storage webhook) and do not insert the GP until verified.

### Medium

**S-03 Reports can be forged** · Medium · **W7: Fixed** · Owner: W3 (migration 0007, Report button)
- The `report` insert policy on `moderation_flags` only checks `source`, `reporter_id` and `status`. A reporter
  chooses `profile_id`, `target_id`, `excerpt` and `matched_words` freely, so an admin can be shown a fake quote
  attributed to an innocent player and suspend them. No limit on how many reports one player sends.
- **Fix:** drop direct inserts; add `report_content(target_type, target_id, reason)` security definer function that
  copies `profile_id` and `excerpt` from the real post, comment or profile, refuses self-reports and duplicates,
  and rate-limits (for example 20 per day per reporter). The Report button calls only that.

**S-04 gg ledger exposes who liked what to everyone, including logged-out visitors** · Medium · **W7: Fixed** · Owner: W2 (migration 0006)
- `gg_ledger` has `for select using (true)` with no role, so `anon` can read `liker_id`, `post_id`, `receiver_id`
  for every post, including hidden, removed and expired ones. `post_likes` itself is authenticated-only, so this
  bypasses that rule.
- **Fix:** `drop policy "read" on gg_ledger; create policy "read own" ... to authenticated using (receiver_id = auth.uid() or liker_id = auth.uid() or is_admin())`.
  The UI needs only counts (already on `profiles.gg_earned`).

**S-05 GP view history is visible to every player** · Medium · **W7: Fixed** · Owner: W1 (0005) with W4 (recommendations)
- `post_views` read policy is `to authenticated using (true)`: any player can list which GP's another player
  watched and when. The privacy policy says view data is for counts and recommendations only.
- **Fix:** read own rows only (`profile_id = auth.uid()`) plus `is_admin()`; counts come from the `post_feed` view.
  Because `post_feed` is `security_invoker`, move the count into a security definer function or a counter column.

**S-06 Moderation details are public** · Medium · **W7: Fixed** · Owner: W3 (0007)
- `profiles` is readable by `anon` with all columns, including `status_reason` and `suspended_until`. A suspension
  reason written by an admin ("hate speech in comments") is public to anyone with the API key, which is a privacy
  and defamation risk, and it is more than the privacy policy promises (moderation records are "only you and our admins").
- **Fix:** move `status_reason` (and ideally `status`, `suspended_until`, `steam_id64`) to a `profile_private`
  table readable by the owner and admins, or revoke column `select` on those columns from `anon, authenticated`
  and expose them through a security definer function for the owner.

**S-07 Any URL can be an avatar** · Medium · **W7: Fixed** · Owner: W2 (0006)
- `grant update (avatar_url)` lets a player set `avatar_url` to any URL via the API. `Avatar.tsx` renders it with
  a plain `<img>`, so every viewer's browser requests the attacker's server (IP and timing tracking) and moderation
  of avatar images is bypassed.
- **Fix:** check constraint or trigger: `avatar_url` must start with the project's
  `/storage/v1/object/public/avatars/<id>/` prefix, or set it only from the server action and revoke the column grant.

**S-08 Media of removed content and expired stories stays public** · Medium · **W7: Fixed** · Owner: W1 (0005) with W3
- Both buckets are `public = true`. Hiding a post or expiring a story hides the row but the file URL keeps working
  forever, which conflicts with the privacy policy (stories deleted within 30 days).
- **Fix:** a scheduled job (Supabase cron, free tier) that deletes files of stories older than 30 days and of
  `removed` content; later consider a private bucket with signed URLs for stories.

**S-09 Banned and suspended players can still edit their public profile** · Medium · **W7: Fixed** · Owner: W3 (0007)
- The `update own` policy on `profiles` does not check `is_active()`. A banned player can keep changing bio,
  display name, avatar and ON AIR link (abuse after the ban).
- **Fix:** add `and (select public.is_active())` to the `using` clause of the profile update policy (admins bypass
  through their security definer functions).

**S-10 No security headers** · Medium · Owner: W5 · **Fixed** (W5)
- Added in `next.config.ts` for every route: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`,
  `Content-Security-Policy: frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'`,
  `Referrer-Policy: strict-origin-when-cross-origin`, `Strict-Transport-Security` (2 years),
  `Permissions-Policy` (camera and microphone only for GG itself, no geolocation, payment, USB, topics), and
  `poweredByHeader: false`. Checked by `tests/e2e/platform.spec.ts`.
- **Follow-up (platform-lead, Low):** a full script CSP needs nonces (Next injects inline scripts) and allow-lists
  for the Twitch, YouTube and Kick embeds plus Supabase. Do it as its own ticket with testing.

### Low

**S-11 `is_admin(uid)` and `is_active(uid)` accept any user id** · Low · **W7: Fixed** · Owner: W3
- Both are security definer and executable by `anon` and `authenticated` with an argument, so anyone can learn
  which accounts are admins (`rpc('is_admin', { uid })`), which helps targeted phishing.
- **Fix:** add zero-argument versions used by policies and revoke execute on the one-argument versions from
  `anon, authenticated`.

**S-12 Logged-out visitors learn that /control exists** · Low · **W7: Fixed** · Owner: W3
- Signed-in non-admins get a 404 (good), but the proxy sends logged-out visitors to `/login?next=/control`.
  STANDARDS say /control is a 404 for non-admins. **Fix:** in `proxy.ts`, rewrite `/control` to the 404 page when
  not signed in. The smoke test accepts either behaviour.

**S-13 Admin passcode cookie never expires server-side** · Low · **W7: Accepted risk (deferred)** · Owner: W3
- `passKey` is `sha256(ADMIN_PASSCODE:userId)`: the same value forever, so a leaked cookie works until the
  passcode changes; `maxAge` only limits the browser. The passcode is compared with `!==` (not constant time)
  and there is no attempt limit (risk is limited because the caller must already be a signed-in admin).
- **Fix:** HMAC over `userId + issuedAt`, check age on the server, compare with `crypto.timingSafeEqual`, and lock
  after 5 wrong attempts per hour.

**S-14 Email redirect built from the Origin header** · Low · **W7: Fixed** · Owner: W2 `be-auth-identity`
- `signUp` uses `headers().get("origin")` for `emailRedirectTo`. Supabase only allows listed redirect URLs, so
  this is not exploitable if the hosted project's allow-list is tight. **Fix:** use a `NEXT_PUBLIC_SITE_URL` env var.

**S-15 Raw auth errors returned to the sign-up form** · Low · **W7: Fixed** · Owner: W2
- `signUp` returns `error.message` from Supabase ("User already registered"), which confirms which emails have
  accounts. **Fix:** map to friendly messages; keep the details in server logs.

**S-16 Unvalidated id in a PostgREST `or()` filter** · Low · **W7: Fixed** · Owner: whoever owns `allyAction` (actions.ts)
- `allyAction` interpolates `targetId` from the client into `.or(...)`. RLS limits a crafted value to the caller's
  own ally rows, so impact is small. **Fix:** validate `targetId` as a UUID before use (all actions taking ids).

**S-17 Likes and comments on content you cannot see** · Low · **W7: Fixed** · Owner: W2 (gg) and W1 (comments)
- Insert policies on `post_likes` and `comments` do not check that the post is visible or unexpired. A player can
  gg hidden or expired posts by id to farm gg toward drops. **Fix:** add
  `exists (select 1 from posts p where p.id = post_id and p.status = 'visible' and (p.expires_at is null or p.expires_at > now()))`.

**S-18 Drops can be farmed with extra accounts** · Low (abuse) · **W7: Accepted risk** · Owner: W2 with `abuse-fraud-engineer`
- One gg per liker per post is enforced, but new accounts can gg freely. **Fix later:** count gg only from accounts
  older than N days or with confirmed email; watch for clusters in /control stats.

**S-19 Authors can delete content under review** · Low · **W7: Accepted risk (deferred)** · Owner: W3
- `delete own` on posts and comments removes the evidence of an open flag. **Fix:** soft-delete (status
  `removed` by author) or block delete while an open flag exists.

**S-20 Password policy and auth settings of the hosted project** · Low · **W7: Open (hosted settings, release checklist)** · Owner: platform-lead
- Local `supabase/config.jsonc` allows 6-character passwords and disables email confirmation; the app asks for 8.
  **Fix on the hosted project:** minimum length 8, email confirmation on, leaked-password protection on,
  captcha on sign-up if bots appear, redirect allow-list limited to the production and preview domains.

## Checked and fine

- RLS enabled on every table in 0001-0003; no table without policies that should have them.
- Column grants stop players from changing `status`, `is_verified`, `steam_id64`, `gg_earned`, `username_changes`.
- G TOKEN cooldown enforced in a trigger (`guard_username_change`), not only in the UI.
- Admin RPCs (`admin_set_status`, `admin_set_verified`, `admin_set_content_status`, `admin_dismiss_flag`,
  `admin_stats`, `admin_verification_candidates`) all check `is_admin()` first and write an audit row.
- `roll_drop` execute revoked from players; drops only through the `drop_on_gg` trigger.
- `auto_moderate` builds a regex from banned words, but words are limited to `[[:alnum:] ]`, so no regex injection.
- `handle_new_user` sanitises the username from metadata; security definer with empty `search_path`.
- Allies: only the addressee can accept, only status can change, one bond per pair.
- ON AIR URL is constrained in the database and re-parsed in `parseStream`; embeds use fixed hosts.
- /control: 404 for signed-in non-admins on both the page and every server action; second passcode lock; `noindex`.
- Storage: players write only under their own `<uid>/` folder; MIME types and size limits set on both buckets.
- No secrets in tracked files (`git ls-files` scan for service keys, JWTs, `sb_secret_`, Steam key, passcode);
  `.env*` ignored except `.env.example`, which holds placeholders only.

## Checklist for migrations 0005-0008 (appsec gate)

1. RLS enabled on every new table, with explicit `to authenticated` (or `anon` only when public on purpose).
2. Players cannot write server-owned columns: use column grants or triggers, never trust client values for
   time, duration, counts, rarity or scores.
3. Security definer functions: `set search_path = ''`, check the caller, revoke execute from `anon, authenticated`
   unless players must call them.
4. Steam and skill-score tables (W4): written only by the server (service role key in env, never in the client
   bundle), STEAM_API_KEY only in env, Steam data deleted when the player unlinks (privacy policy promise).
5. Storage: paths start with `auth.uid()`, MIME and size limits, no URLs from outside our buckets.
6. Anything players see about other players goes through a policy that matches the privacy policy's
   "Who sees your data" section.

## W7 remediation (security fixes, 08/12/2026)

- **Team:** `appsec-lead` (Gadi Ronen, supervisor and gate) with `be-rls`, `be-auth-identity`, `be-media-pipeline`,
  `be-moderation-service`; reviewed by `security-code-reviewer`.
- **Branch:** `claude/project-thread-gqnbiv` (integration of W1-W6). New SQL: `supabase/migrations/0009_security_hardening.sql`
  (forward-only, after 0001-0008).
- **How it was checked:** 0001-0009 applied on a scratch PostgreSQL 16 (port 54399, Supabase auth/storage stubs) both on an
  empty database and on one with existing data (reason moved, view counts backfilled). Scripted tests as `authenticated`,
  `anon` and `service_role` for every row below; all passed. `npm run lint`, `npm run typecheck` and `npx next build` pass.

| ID | Status | Where / why |
|---|---|---|
| S-01 | Fixed | `signIn` in `src/app/actions.ts` now uses `safeNextPath` (the old `safeNext` is removed). Confirm route fixed in W5. |
| S-02 | Fixed, one residual accepted | 0009 replaces `posts_media_guard` (security definer). For player inserts it forces `status`, `created_at`, `view_count` and `expires_at` (story = now + 24 h, others null), requires a length on every video, and `storage_url_ok()` requires `media_url` / `thumbnail_url` to be `https://<ref>.supabase.co` (or the local stack) `/storage/v1/object/public/media/<auth.uid()>/…`, no query string or `..`, an object that really exists in `storage.objects`, with a MIME family matching `media_type` (thumbnail = image). 0005's `strpos` check accepted any host. Optional exact pin: `app.media_origin` setting. **Accepted risk:** the `duration_s` value is still measured by the browser (the server cannot decode video). It is capped at 60 s by the constraints and the file at 50 MB by the bucket; impact is a long clip breaking a content rule, which moderation can hide. Ticket for `be-media-pipeline`: ffprobe Edge Function or storage webhook that verifies length before the GP goes visible. |
| S-03 | Fixed | 0007: direct inserts dropped, `report_content()` copies owner and excerpt, refuses self and duplicates, 10/hour and 30/day. 0009 adds question/answer targets and rejects malformed ids. |
| S-04 | Fixed | 0009: `gg_ledger` readable only by receiver, liker or admin (`anon` none). Drop progress reads `profiles.gg_earned` (`getDropProgress` in `src/lib/data.ts`), kept by the `drop_on_gg` trigger, so no definer function is needed. |
| S-05 | Fixed | 0009: `post_views` read own rows (and admins). New `posts.view_count` counter kept by a security definer trigger, backfilled; `post_feed.view_count` reads it. |
| S-06 | Fixed | 0009: reasons moved to `profile_moderation` (RLS: the player and admins), `profiles.status_reason` dropped, `admin_set_status` writes there. App reads it through the embed `profile_moderation(status_reason)` (`STATUS_REASON` / `statusReason` in `src/lib/data.ts`; AccountGate, feed, create, /control). `status` and `suspended_until` stay public: status is needed to hide banned players, an end date without a reason is low risk. |
| S-07 | Fixed | 0009 trigger `profiles_avatar_guard`: a changed `avatar_url` must be null or the player's own image in the `avatars` bucket (same `storage_url_ok` rules). |
| S-08 | Fixed | 0009 `media_cleanup_candidates()` (files of removed posts, expired stories, deleted posts, replaced avatars; 1 day grace; hidden content kept for restore) and `purge_expired_stories()` (rows 7 days after expiry unless a report is open), both service role only. Daily job `src/app/api/cron/media-cleanup/route.ts` (Bearer `CRON_SECRET`, constant-time compare, 404 otherwise) deletes through the Storage API; schedule in `vercel.json`. Files stay reachable up to about 2 days after expiry or removal. **Release condition:** set `CRON_SECRET` and `SUPABASE_SECRET_KEY` on Vercel. Private bucket with signed URLs for stories stays a later improvement. |
| S-09 | Fixed | 0007: restrictive "active only" on profile updates and new uploads. 0009 adds insert/update/delete blocks on `profile_platforms`, `profile_games`, `profile_favorite_games`, `profile_loadout`, and on overwriting files in `media` / `avatars`. |
| S-10 | Fixed | W5, `next.config.ts`. |
| S-11 | Fixed | 0009: `is_admin(uid)` returns true for another id only when the caller is an admin (or there is no player session); execute on `is_admin`, `is_active`, `is_banned` revoked from `anon` (no anon policy uses them). |
| S-12 | Fixed | `src/proxy.ts` rewrites `/control` to a 404 for logged-out visitors. |
| S-13 | Accepted risk (deferred) | Needs a cookie format change and attempt counter; the caller must already be a signed-in admin. Ticket for `be-admin-api` before the admin team grows. |
| S-14 | Fixed | `signUp` uses `NEXT_PUBLIC_SITE_URL` (added to `.env.example`), Origin header only as a fallback. |
| S-15 | Fixed | `signUp` logs the auth error and returns a generic message. |
| S-16 | Fixed | `allyAction` and `declineAlly` validate the id as a UUID; report and /control actions already did. |
| S-17 | Fixed | 0009 restrictive insert policies on `post_likes` and `comments`: post must be visible and not expired. |
| S-18 | Accepted risk | Abuse, not a vulnerability; `abuse-fraud-engineer` watches clusters after launch. |
| S-19 | Accepted risk (deferred) | The flag keeps an excerpt copied at report time, so evidence survives a delete; soft-delete is a T&S ticket. |
| S-20 | Open, not code | Hosted Supabase settings (min length 8, email confirmation, leaked-password check, redirect allow-list): `platform-lead` on the release checklist. |
| Ask an Expert | Fixed | 0009: banned words auto-flag questions and answers (`auto_moderate` + triggers), `question`/`answer` flag targets, `report_content` and `admin_set_content_status` handle them, banned authors hidden. UI: Report on questions and answers in `src/app/ask/[id]/page.tsx`; /control shows, links and hides them. |

**Checklist for 0005-0008:** RLS on every new table with explicit roles (yes). Server-owned columns: 0005 media guard
replaced by the stronger 0009 guard; 0006 bookkeeping columns revoked; 0008 expert tables have no update grant.
Security definer functions pin `search_path = ''`, check the caller and restrict execute (0006 `complete_onboarding`,
0007 admin RPCs, 0008 `refresh_skill_scores` service role only; 0008 match/pick functions are invoker). Steam key and
service role key only in server env (`src/lib/supabase/admin.ts` is `server-only`). Storage paths start with the
player id. Public Steam and score data match the W4 data-use note (privacy-counsel to confirm).

**Appsec gate: PASS with conditions.** Every High and Medium finding is fixed; S-02's browser-measured clip length is an
accepted residual (be-media-pipeline ticket). Conditions before go-live: apply 0009 on the hosted project, set
`CRON_SECRET` and `SUPABASE_SECRET_KEY` on Vercel so the S-08 cleanup runs, and apply the S-20 hosted auth settings.
Deferred Lows: S-13, S-18, S-19.
