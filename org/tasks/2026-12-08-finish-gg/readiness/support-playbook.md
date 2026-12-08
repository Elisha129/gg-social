# Support Playbook

**Task:** finish GG end to end (W6) · **Owners:** `head-of-customer-success`, `cs-manager` · **Date:** 08/12/2026

## Support channels (beta)
| Channel | Use | Staffed by |
|---|---|---|
| Support email (**address pending founder decision**, e.g. support@ on the GG domain) | Account, login, appeals, privacy requests | T1 (`support-t1-a`, `support-t1-b`) |
| Help center (W5, `help-center-writer`) | Self-serve answers; every macro below links to an article | help-center-writer |
| In-app Report button (W3) | Content and player reports, goes to the `/control` flag queue, not to support | T&S |
| Discord `#beta-feedback` / `#bug-reports` | Bugs and ideas from beta players | `support-t2-technical`, `voice-of-customer` |
Support replies in English by default and in Hebrew if the player writes in Hebrew.

## SLAs (beta, business hours Sun-Thu 09:00-18:00 Israel time)
| Priority | Examples | First response | Resolution target |
|---|---|---|---|
| P1 Urgent | Account taken over, minor at risk, threat of harm, leaked personal data, site down | 1 h (also outside hours via founders' on-call) | 4 h or escalated |
| P2 High | Can't log in, lost drop or cosmetics, wrongly suspended, upload broken | 4 business h | 1 business day |
| P3 Normal | How-to, G TOKEN change, Steam link, PRO tag | 1 business day | 3 business days |
| P4 Low | Feedback, feature ideas | 2 business days | Logged and thanked |
Target: first response SLA met on 90% of tickets; CSAT >= 4.3/5 (one-question survey after close).

## Top 15 questions and macros
Placeholders: `{gtoken}`, `{date}`, `{link}`. Each macro ends with "Anything else? Just reply. GG Support".

1. **I can't log in.** "Sorry about that. Use *Forgot password* on the log in page; the reset link arrives in a few minutes (check spam). If you signed up with a different email, reply with it and we'll check."
2. **I didn't get the confirmation email.** "Check spam and promotions. If it isn't there after 10 minutes, reply from the address you signed up with and we'll resend it."
3. **How do I change my G TOKEN?** "Go to Settings. Your G TOKEN can be changed during your first 3 months on GG; after that, once every 2 years. Your next change is available from {date}."
4. **Can you change my G TOKEN early?** "The 2-year rule keeps G TOKENs trustworthy, so we can't change it early. The exception is a G TOKEN that breaks our guidelines or exposes your personal details; reply and tell us which applies."
5. **My GP won't upload.** "GP's can be up to 60 seconds. Clips longer than that are rejected; trim it and try again. If a short clip still fails, reply with the file type, size and your device and browser."
6. **How do drops work?** "You get a drop every 25 gg you receive from other players (your own gg don't count, and each gg counts once). Open Pings to reveal it, then equip it on your profile. Drop chances: 80% / 19% / 1%."
7. **I should have a drop but didn't get one.** "Drops count gg you receive from other players, not gg you give. Each player's gg on a post counts once, even if they remove it and give it again, and gg on your own posts never count. Reply with your G TOKEN and we'll check your gg history." → T2 if count is wrong.
8. **Why don't I have a skill score?** "Your skill score comes from your Steam play data. Link Steam in Settings and set your Steam game details to public. The first score can take up to 24 hours."
9. **My skill score is wrong / too low.** "The beta score uses your Steam hours and achievements; it's still being tuned. Tell us which game looks off and we'll pass it to the data team." → log for `voice-of-customer` and `skill-score-validator`.
10. **What does Skilled vs Persistent mean?** "Skilled means your results are strong for the time you've played. Persistent means you've put in a lot of hours and are building up. Both are good badges; they show how you play, not how much you're worth."
11. **How do I get the PRO tag?** "The PRO tag is for verified competitive players, creators and teams. Request it in Settings; we review within 7 days. Criteria: {help center link}."
12. **My post was removed / I was flagged.** "A moderator reviewed it against our community guidelines. If you think it was a mistake, reply with the post link and why, and we'll send it to an appeals reviewer who wasn't involved."
13. **My account is suspended.** "Your account was suspended on {date} for: {reason}. It returns on {until}. You can appeal by replying to this email within 14 days."
14. **How do I report someone?** "Use the Report button on the post, comment or profile. Our team reviews every report. If you're in danger, contact local emergency services first."
15. **How do I delete my account or my data?** "Reply from your account email and confirm. We delete your account and personal data within 30 days, as described in our privacy policy." → privacy request log, `privacy-counsel` informed.

## Escalation path
```
T1 (support-t1-a: account/login · support-t1-b: content/moderation)
  -> T2 (support-t2-technical): bugs, data mismatches (drops, gg counts, score), repro + logs
       -> engineering: GitHub issue labelled bug + area (W1-W5 owner), P1 pings be-eng-manager / fe-eng-manager directly
  -> T&S (head-of-trust-safety on-call): harassment, threats, minors, impersonation, appeals
  -> privacy-counsel: data requests, leaks
  -> cs-manager -> head-of-customer-success -> coo: SLA breach or anything P1 not owned in 1 h
```
- T1 escalates within 30 min for P1, same day for P2. Never promise a fix date engineering hasn't given.
- Every escalation carries: G TOKEN, what happened, steps, screenshots, what the player was told.
- Weekly: `voice-of-customer` reports the top 5 ticket drivers to `head-of-customer-success`, `cpo` and the W owners.

## Appeals process
1. Player appeals by replying to the suspension/removal email or via support, within **14 days**.
2. `cs-manager` logs it and routes to `appeals-specialist` (T&S); the original reviewer never decides the appeal.
3. Decision within **3 business days** (P1 within 24 h): **uphold**, **reduce** (e.g. shorten suspension) or **overturn** (restore content, unsuspend via `/control`, logged in `moderation_actions`).
4. Player gets the decision and the reason with macro 13 variants. One appeal per action. Bans can be appealed once more after 6 months.
5. Overturns are counted as false enforcement in tns-operations.md metrics.

## Readiness check before campus launch
- [ ] Support email live (founder decision) · [ ] help center live (W5) · [ ] Report button live (W3)
- [ ] Macros loaded in the support inbox · [ ] on-call rota for P1 · [ ] appeals specialist trained on `/control`

---
Signed: `head-of-customer-success` (Orit Hadad) · `cs-manager` (Eyal Brosh) · 08/12/2026
