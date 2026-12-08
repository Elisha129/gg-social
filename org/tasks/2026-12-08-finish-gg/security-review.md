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

**S-01 Open redirect after login and email confirmation** · High · Owner: W5 (confirm route, fixed), W2 `be-auth-identity` (actions.ts)
- `safeNext()` in `src/app/actions.ts` and the check in `src/app/auth/confirm/route.ts` accept `next=/\evil.com`:
  it starts with `/` and not `//`, but browsers and `new URL()` read `\` as `/`, so `new URL("/\\evil.com", origin)`
  is `https://evil.com/` (verified with Node). A phishing link `/login?next=/%5Cevil.com` sends a player to a fake
  site right after a real login.
- **Fixed in W5:** new `src/lib/safe-next.ts` (`safeNextPath`) rejects `//`, backslashes and control characters and
  checks the parsed origin; `/auth/confirm` uses it.
- **Open:** `signIn` in `src/app/actions.ts` (owned by another workstream; W5 was told not to edit it). Replace
  `safeNext(form.get("next"))` with `safeNextPath(form.get("next"))`. One-line change.

**S-02 Players control story expiry, GP length and media URLs** · High · Owner: W1 (migration 0005)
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

**S-03 Reports can be forged** · Medium · Owner: W3 (migration 0007, Report button)
- The `report` insert policy on `moderation_flags` only checks `source`, `reporter_id` and `status`. A reporter
  chooses `profile_id`, `target_id`, `excerpt` and `matched_words` freely, so an admin can be shown a fake quote
  attributed to an innocent player and suspend them. No limit on how many reports one player sends.
- **Fix:** drop direct inserts; add `report_content(target_type, target_id, reason)` security definer function that
  copies `profile_id` and `excerpt` from the real post, comment or profile, refuses self-reports and duplicates,
  and rate-limits (for example 20 per day per reporter). The Report button calls only that.

**S-04 gg ledger exposes who liked what to everyone, including logged-out visitors** · Medium · Owner: W2 (migration 0006)
- `gg_ledger` has `for select using (true)` with no role, so `anon` can read `liker_id`, `post_id`, `receiver_id`
  for every post, including hidden, removed and expired ones. `post_likes` itself is authenticated-only, so this
  bypasses that rule.
- **Fix:** `drop policy "read" on gg_ledger; create policy "read own" ... to authenticated using (receiver_id = auth.uid() or liker_id = auth.uid() or is_admin())`.
  The UI needs only counts (already on `profiles.gg_earned`).

**S-05 GP view history is visible to every player** · Medium · Owner: W1 (0005) with W4 (recommendations)
- `post_views` read policy is `to authenticated using (true)`: any player can list which GP's another player
  watched and when. The privacy policy says view data is for counts and recommendations only.
- **Fix:** read own rows only (`profile_id = auth.uid()`) plus `is_admin()`; counts come from the `post_feed` view.
  Because `post_feed` is `security_invoker`, move the count into a security definer function or a counter column.

**S-06 Moderation details are public** · Medium · Owner: W3 (0007)
- `profiles` is readable by `anon` with all columns, including `status_reason` and `suspended_until`. A suspension
  reason written by an admin ("hate speech in comments") is public to anyone with the API key, which is a privacy
  and defamation risk, and it is more than the privacy policy promises (moderation records are "only you and our admins").
- **Fix:** move `status_reason` (and ideally `status`, `suspended_until`, `steam_id64`) to a `profile_private`
  table readable by the owner and admins, or revoke column `select` on those columns from `anon, authenticated`
  and expose them through a security definer function for the owner.

**S-07 Any URL can be an avatar** · Medium · Owner: W2 (0006)
- `grant update (avatar_url)` lets a player set `avatar_url` to any URL via the API. `Avatar.tsx` renders it with
  a plain `<img>`, so every viewer's browser requests the attacker's server (IP and timing tracking) and moderation
  of avatar images is bypassed.
- **Fix:** check constraint or trigger: `avatar_url` must start with the project's
  `/storage/v1/object/public/avatars/<id>/` prefix, or set it only from the server action and revoke the column grant.

**S-08 Media of removed content and expired stories stays public** · Medium · Owner: W1 (0005) with W3
- Both buckets are `public = true`. Hiding a post or expiring a story hides the row but the file URL keeps working
  forever, which conflicts with the privacy policy (stories deleted within 30 days).
- **Fix:** a scheduled job (Supabase cron, free tier) that deletes files of stories older than 30 days and of
  `removed` content; later consider a private bucket with signed URLs for stories.

**S-09 Banned and suspended players can still edit their public profile** · Medium · Owner: W3 (0007)
- The `update own` policy on `profiles` does not check `is_active()`. A banned player can keep changing bio,
  display name, avatar and ON AIR link (abuse after the ban).
- **Fix:** add `and (select public.is_active())` to the `using` clause of the profile update policy (admins bypass
  through their security definer functions).

**S-10 No security headers** · Medium · Owner: W5 · **Fixed**
- Added in `next.config.ts` for every route: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`,
  `Content-Security-Policy: frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'`,
  `Referrer-Policy: strict-origin-when-cross-origin`, `Strict-Transport-Security` (2 years),
  `Permissions-Policy` (camera and microphone only for GG itself, no geolocation, payment, USB, topics), and
  `poweredByHeader: false`. Checked by `tests/e2e/platform.spec.ts`.
- **Follow-up (platform-lead, Low):** a full script CSP needs nonces (Next injects inline scripts) and allow-lists
  for the Twitch, YouTube and Kick embeds plus Supabase. Do it as its own ticket with testing.

### Low

**S-11 `is_admin(uid)` and `is_active(uid)` accept any user id** · Low · Owner: W3
- Both are security definer and executable by `anon` and `authenticated` with an argument, so anyone can learn
  which accounts are admins (`rpc('is_admin', { uid })`), which helps targeted phishing.
- **Fix:** add zero-argument versions used by policies and revoke execute on the one-argument versions from
  `anon, authenticated`.

**S-12 Logged-out visitors learn that /control exists** · Low · Owner: W3
- Signed-in non-admins get a 404 (good), but the proxy sends logged-out visitors to `/login?next=/control`.
  STANDARDS say /control is a 404 for non-admins. **Fix:** in `proxy.ts`, rewrite `/control` to the 404 page when
  not signed in. The smoke test accepts either behaviour.

**S-13 Admin passcode cookie never expires server-side** · Low · Owner: W3
- `passKey` is `sha256(ADMIN_PASSCODE:userId)`: the same value forever, so a leaked cookie works until the
  passcode changes; `maxAge` only limits the browser. The passcode is compared with `!==` (not constant time)
  and there is no attempt limit (risk is limited because the caller must already be a signed-in admin).
- **Fix:** HMAC over `userId + issuedAt`, check age on the server, compare with `crypto.timingSafeEqual`, and lock
  after 5 wrong attempts per hour.

**S-14 Email redirect built from the Origin header** · Low · Owner: W2 `be-auth-identity`
- `signUp` uses `headers().get("origin")` for `emailRedirectTo`. Supabase only allows listed redirect URLs, so
  this is not exploitable if the hosted project's allow-list is tight. **Fix:** use a `NEXT_PUBLIC_SITE_URL` env var.

**S-15 Raw auth errors returned to the sign-up form** · Low · Owner: W2
- `signUp` returns `error.message` from Supabase ("User already registered"), which confirms which emails have
  accounts. **Fix:** map to friendly messages; keep the details in server logs.

**S-16 Unvalidated id in a PostgREST `or()` filter** · Low · Owner: whoever owns `allyAction` (actions.ts)
- `allyAction` interpolates `targetId` from the client into `.or(...)`. RLS limits a crafted value to the caller's
  own ally rows, so impact is small. **Fix:** validate `targetId` as a UUID before use (all actions taking ids).

**S-17 Likes and comments on content you cannot see** · Low · Owner: W2 (gg) and W1 (comments)
- Insert policies on `post_likes` and `comments` do not check that the post is visible or unexpired. A player can
  gg hidden or expired posts by id to farm gg toward drops. **Fix:** add
  `exists (select 1 from posts p where p.id = post_id and p.status = 'visible' and (p.expires_at is null or p.expires_at > now()))`.

**S-18 Drops can be farmed with extra accounts** · Low (abuse) · Owner: W2 with `abuse-fraud-engineer`
- One gg per liker per post is enforced, but new accounts can gg freely. **Fix later:** count gg only from accounts
  older than N days or with confirmed email; watch for clusters in /control stats.

**S-19 Authors can delete content under review** · Low · Owner: W3
- `delete own` on posts and comments removes the evidence of an open flag. **Fix:** soft-delete (status
  `removed` by author) or block delete while an open flag exists.

**S-20 Password policy and auth settings of the hosted project** · Low · Owner: platform-lead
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
