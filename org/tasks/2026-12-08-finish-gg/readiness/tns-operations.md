# Trust and Safety Operations

**Task:** finish GG end to end (W6) · **Owners:** `head-of-trust-safety`, `tns-ops-analyst` · **Date:** 08/12/2026

## What exists (from `supabase/migrations/0002`)
- `moderation_flags`: `source` auto (banned word in a post or comment) or report (player); `status` open / resolved / dismissed.
- `moderation_actions` audit log: suspend, unsuspend, ban, verify, unverify, hide_content, restore_content.
- `profiles.status` active / suspended (with `suspended_until`) / banned. Suspended players cannot post.
- `verification_requests` for the PRO tag (pending / approved / rejected).
- Decided: bad language is flagged to admins only, never auto-suspended (STANDARDS).
- **Missing for this plan (W3):** a `warn` action, flags on GP's and stories, Report button, guidelines page. Until `warn` exists, record warnings as `resolved` flags with reason "warn" and send the macro by email.

## Flag queue SLA
| Severity | Examples | Time to first action |
|---|---|---|
| S1 Critical | Threats of violence, self-harm, sexual content with minors, doxxing | 1 h, 24/7 best effort (founders' on-call); hide first, then review |
| S2 High | Harassment, hate speech, sexual content, impersonation | 12 h |
| S3 Normal | Bad language (auto flags), spam, misleading G TOKEN | 48 h |
| S4 Low | Off-topic, low quality | 5 days or dismiss |
Queue rule: oldest S1/S2 first, then auto flags in batches. No open flag older than 72 h.

## Enforcement ladder
Applies per player over a rolling 90 days. Severity can skip steps (S1 goes straight to ban, S2 can go straight to suspend).

| Step | When | Action in `/control` | Player sees |
|---|---|---|---|
| 0. Flag | Auto or report | Flag in queue | Nothing (bad language flags are admin-only) |
| 1. Warn | First confirmed S3 | Hide content if needed + warning | Email: what, which rule, next step |
| 2. Suspend 3 days | Second confirmed S3 or first S2 | `admin_set_status(suspended, until +3d)` | Suspension notice + appeal link |
| 3. Suspend 14 days | Third confirmed or repeated S2 | `suspended, until +14d` | Same |
| 4. Ban | S1, or confirmed after step 3, or ban evasion | `admin_set_status(banned)` | Ban notice + one appeal |
Every step writes `moderation_actions` with a reason and `flag_id`. Two-person rule for bans (a second admin confirms) and for any action on a PRO account.

## Reviewer checklist (per flag)
1. Read the full content and context (thread, previous posts), not just the excerpt or matched word.
2. Is the matched word used to attack someone, or is it game talk / self-directed? Game banter is not a violation.
3. Which guideline does it break? Name it. No rule, no action: dismiss.
4. Check the player's history in `moderation_actions` (last 90 days) and pick the ladder step.
5. Any sign of a minor, a threat or personal data? Escalate S1 to `head-of-trust-safety` and `youth-safety-specialist` now.
6. Act: dismiss, hide content, warn, suspend or ban. Write a reason a player can understand.
7. Resolve the flag; if a word causes repeated false flags, propose a change to `banned_words`.

## Metrics (`tns-ops-analyst`, weekly dashboard from `moderation_flags` and `moderation_actions`)
| Metric | Definition | Target (beta) |
|---|---|---|
| Time to action | Median `resolved_at - created_at`, by severity | S1 < 1 h, S2 < 12 h, S3 < 48 h |
| SLA breach | % flags past SLA | < 5% |
| False flag rate | Dismissed / all closed auto flags | < 40%, review word list above 50% |
| Report precision | Reports leading to action / all reports | Tracked, no target |
| Overturn rate | Appeals overturned / appeals decided | < 15% |
| Queue size | Open flags at 09:00 daily | < 30 |
| Flags per 100 posts | Content health | Tracked with head-of-community |

## PRO tag criteria
Granted from `verification_requests` by `pro-tag-verifier`, approved in `/control`, decision within 7 days. At least **one** of:
- **Competitive player:** ranked in the top tier of a supported game's official ranked mode, or played in an organised tournament or league in the last 12 months (screenshot of ranked page or official results link).
- **Creator:** 1,000+ followers on a gaming channel, with proof of ownership (link the GG profile from that channel or post a code).
- **Team or club:** recognised esports team, university club (e.g. Ruppin gaming club) with an official contact.
And **all** of: account in good standing (no suspension in 90 days), real profile (avatar, bio, Rotation), 30+ days on GG, G TOKEN not impersonating anyone.
Remove (`unverify`) on ban, impersonation or a confirmed S2. Skill score alone never grants PRO (until `research-methodologist` signs it).

## Launch readiness (T&S gate)
- [ ] Guidelines published (W3, `policy-lead`) · [ ] Report button + flags on GP's and stories (W3)
- [ ] Two admins with `/control` access and on-call rota · [ ] warn action or interim process agreed
- [ ] Starter `banned_words` list reviewed for false positives (Hebrew and English)

---
Signed: `head-of-trust-safety` (Nurit Ganor) · `tns-ops-analyst` (Ariel Shamir) · 08/12/2026
