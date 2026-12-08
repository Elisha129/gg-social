# UX uplift: guardrails from T&S, Customer Success, Legal/Privacy and Security

**Summit:** UX uplift after founder feedback (Elisha, 08/12/2026: "no profile setup process, UX a bit boring")
**Voices:** `head-of-trust-safety` (Nurit Ganor), `youth-safety-specialist` (Merav Asaf), `head-of-customer-success` (Orit Hadad),
`voice-of-customer` (Rafi Dagan), `onboarding-specialist` (Keren Atias), `privacy-counsel` (Adv. Michal Ronen),
`age-compliance-counsel` (Adv. Ron Hayun), `appsec-lead` (Gadi Ronen) · **Date:** 08/12/2026 · read-only review, no code changed

**Where we start (verified in the repo):** `SignupForm.tsx` / `signUp` ask only for name, G TOKEN, email and password. There is **no age
check and no terms or guidelines acceptance**. No birth date exists in any migration. There is no private-profile or notification setting.
`/privacy` promises "at least 13", but nothing enforces it. Gates still open: L-3 (no delete-account button), S-2 (no password reset),
T-1 (no `warn`), L-1 (policies still drafts). Our position: these are not blockers to excitement. They are part of the setup flow.

## 1. Setup flow: what it must include, and how to keep it light
Rule: **one decision per screen, at most 3 required taps of "boring" stuff, everything else skippable and finishable later.**

| Must include | Owner | Light version |
|---|---|---|
| Age gate, 13+ | `age-compliance-counsel` | A neutral birth month + year picker on the sign-up screen ("When did you start gaming? / Birth year" style is **not** OK; ask plainly). No default value, and no hint about the cutoff. Under 13: a friendly stop screen, nothing stored, and a block cookie so the user can't go back and pick another year. Store only `birth_year_month` (or an `is_minor` flag + year), never the full date. 13-17: set the `minor` flag (drives section 2). Where EEA consent age is 16: show a parent-consent notice. |
| Terms, privacy and guidelines acceptance | `privacy-counsel`, `policy-lead` | One checkbox under the sign-up button: "I agree to the Terms and Community Guidelines and have read the Privacy Policy" with links. Store `accepted_terms_version` + timestamp (needed when the drafts change after L-1). Then a **3-card swipe "House rules"** in setup (Respect players / Game banter is fine, attacks are not / Report, don't retaliate), each card 1 line + icon, 5 seconds total. |
| Steam data consent | `privacy-counsel`, `appsec-lead` | Steam step is **optional and skippable**. Before the redirect, show one card: "We read your games, hours and achievements. Nothing else. Unlink and delete any time in Settings." Then the button. Never pre-tick. Steam ID stays server-written (column grant), key only in env. |
| Privacy defaults | `privacy-counsel`, `youth-safety-specialist` | Adults: public profile, with Steam hours shown as score only (raw hours opt-in). **Minors: private-by-default for raw Steam stats, no ON AIR, ALLY requests only from players they follow, not shown in "suggested players" to adults.** One toggle screen with the defaults already safe, so "Next" is always the safe choice. |
| G TOKEN rules explained | CS, `ux-writer` | Inline under the field, live: "Free changes until {date}, then once every 2 years." Live availability check with suggestions. Reserve the names of staff, PRO players and brands, and run them through the banned-words check before submit. |
| Avatar / bio / player card | `mod-profiles-stories`, `appsec-lead` | Upload only to the `avatars` bucket (S-07 guard). The bio goes through `auto_moderate`. Preset avatars and cosmetic frames are a fun skip option. Card preview updates live (the "wow" moment): put it **after** the rules screens, so the flow ends on excitement. |
| First follows / ALLY / first post | T&S, `youth-safety-specialist` | Suggestions = PRO + same-game players, never minors shown to adults. First post: prefilled template ("Main game: X. Looking for: Y"), with a visible "Skip". |

Order we recommend: Sign-up (age + 1 checkbox) → confirm email → House rules (3 cards) → G TOKEN/name/avatar → platforms + games →
Steam (optional, consent card) → privacy toggles (safe preset) → first follows → player card reveal → first post (optional).

## 2. Safety for engagement features
- **No dark patterns:** no fake scarcity or countdowns on drops, no "your streak dies in 2h!!" guilt pushes, no confirm-shaming
  ("No, I don't want to win"), no pre-checked opt-ins, and declining must be as easy as accepting. Drop odds (80/19/1) are always visible next to any reveal.
- **Streaks:** a streak freeze (1 per week) and "streak paused, not lost" wording. Streaks never cost money or gate the score. No streaks for minors after 22:00 local time.
- **Notification caps (Pings):** in-app is unlimited. Push/email: max **3 per day, 1 per hour**, quiet hours 22:00-08:00 (minors: no push at all
  in quiet hours, even for ALLY). Every type has its own off switch, and one-tap unsubscribe in email. Moderation notices and security alerts are never capped or muted.
- **Rank reveals, seasons, challenges:** frame scores as "how you play", never shame ("Bottom 10%"). A low rank shows the next step, not a label.
  Challenges must not reward volume that pushes spam (e.g. "post 20 times today") or anything that is unsafe IRL.
- **Matchmaking (youth safety, non-negotiable):** minors are matched only with minors in a ±2 year band. Adults never see minors in rival or
  teammate suggestions, and vice versa. There is no free-text contact on a match, only follow/ALLY, and a minor's ALLY needs mutual follow first.
  Block and Report on every match card. `youth-safety-specialist` signs off on any change to `match`.
- **Invites and referral drops:** reward only after the invitee confirms email **and** is 7 days old with real activity. Max 10 rewarded invites per month.
  Invite links carry no personal data and expire after 14 days. Watch the clusters with `abuse-fraud-engineer` (S-18: drop farming with alt accounts). Do not use invite rewards with minors as a target.
- **Share cards (player card / rank image):** show the G TOKEN, score and games only, never email, Steam ID or real name unless the player chose it.
  Minors' share cards have no QR to the profile by default. Generate them server-side from our own data. No user HTML.
- **Rate limits** on every new write (challenges claim, invites, reactions), as `report_content` does: server-side, never trust client counts or times.

## 3. Help moments inside the product
- **Empty states that teach:** an empty feed explains "Follow 3 players to fill this" with suggestions. Empty Rotation means "Add games or link Steam". Empty Pings means
  "Pings arrive when players gg, follow or ALLY you". No score means "Link Steam and set game details to public. First score in up to 24 h" (macro 8).
- **Tooltips (one-time, dismissible):** gg vs follow vs ALLY, drop progress ("12/25 gg to your next drop"), Skilled vs Persistent (macro 10), PRO tag, G TOKEN lock date.
- **Error recovery:** every error says what happened + what to do, in plain words. Keep form input after an error. GP over 60 s offers "trim" guidance. A failed
  upload has a retry button. Steam private profile gets a deep link to the Steam privacy page. Never show raw Supabase errors (S-15 rule).
- **Password reset (S-2, missing):** "Forgot password?" on /login → Supabase reset email → `/auth/confirm` → new password screen.
  Always reply "If an account exists, we sent a link" (no account enumeration). Use `safeNextPath` and rate limits, and sign out the other sessions after the change.
- **Account deletion (L-3, missing):** Settings → Delete account. Re-enter the password, show what will be deleted, offer "Download my data" first,
  then a 30-day soft-delete (profile hidden at once, restore on login). After that, a hard delete of the rows, the storage files and the Steam data. The confirmation email
  goes to `privacy-counsel`'s request log. Banned players can still delete (a legal right), but the moderation records are kept as the policy allows.
- **Blocked screen** (suspend/ban) stays as is: reason, end date, appeal path. It needs the real inbox (L-2).

## 4. What support expects players to struggle with in their first session (`voice-of-customer`, from macros 1-15 and the gates)
1. Confirmation email not arriving (spam): show "Resend" + "Wrong email? Change it" on the wait screen.
2. G TOKEN taken or wrong format: live check + 3 suggestions.
3. Steam linked but no score: profile private on Steam, or the 24 h wait. The #1 expected P3 ticket.
4. "Where are my drops?": they confuse gg given with gg received. A progress bar on their own profile fixes it.
5. The feed feels empty and dead on day 1. They don't know who to follow, which is the root of "boring".
6. GP upload rejected (over 60 s, file size). Mobile users hit this most.
7. Not knowing what ALLY means vs follow.
8. Forgot password (today that means emailing support). Lost account access is the top P2 driver until S-2 ships.
`onboarding-specialist`: a day-1 / day-3 / day-7 nudge (1 email each, capped as in section 2), each with a single action: finish your card, first follow, first GP.

## 5. Checklist every team must pass for a UX change (attach it to the PR)
- [ ] **T&S:** Can it be used to harass, spam, impersonate or farm drops? Does it have Report/Block where players meet? Do new texts go through `auto_moderate`?
- [ ] **Youth:** Does it change who a minor can see, be seen by or be contacted by? If yes, `youth-safety-specialist` signs.
- [ ] **Privacy:** Does it collect or show any new data? Is it in the data map and the privacy policy, with safe defaults off for minors? Is it deleted with the account?
- [ ] **Legal:** Is consent explicit (no pre-ticks)? Are there no dark patterns from section 2? Are odds/rules visible where rewards are?
- [ ] **Security:** RLS on new tables, server-owned columns protected, rate limits, no client-trusted counts or times, `safeNextPath` on redirects, no secrets in the client.
- [ ] **Notifications:** Is the new Ping type within the caps, with its own off switch, and quiet hours respected?
- [ ] **Support:** Does it have an empty state, an error state and a help article or macro? Is support briefed before release? Is every error a human sentence?
- [ ] **A11y/brand:** Reduced motion respected for reveals and confetti, contrast AA, keyboard reachable (gates A-1, A-2).

**Hand off to:** `pm-onboarding` (setup flow), `pm-matchmaking` (section 2 rules), `be-auth-identity` (reset, delete, age field),
`lifecycle-messaging` (caps, nudges), `help-center-writer` (new articles), `release-manager` (checklist at the gate).
