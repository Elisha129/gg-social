# Task Brief: Finish GG end to end

- **Requested by:** Elisha · **Date:** 08/12/2026 · **Size:** L
- **Accountable executive:** ceo (with cpo, cto, chief-data-officer, coo, cmo)
- **Deadline:** working beta before the semester A deck (03/02/2027)

## Goal
GG works end to end for a real player: sign up, onboard, post POST's, GP's and stories, earn drops,
see a skill score from Steam data, find rivals and teammates, ask experts; admins moderate from /control;
the company around it (support, community, growth, legal, academic) is ready.

## Starting point
PR 3 (3D auth) and PR 4 (v4 Arena Premium redesign, /control gate, ALLY, ON AIR) are merged into this branch.
Built: auth, feed, posts, gg, comments, follows, ALLY, ON AIR, GP vertical feed, Find (players, games, ranks),
Pings, profile with Rotation, /control with flag queue and banned words. Schema has stories, cosmetics,
drops, gg_ledger, skill_scores, player_games (empty).

## Workstreams (each team has a lead who supervises and a gate that reviews)

| # | Workstream | Accountable | Team lead (supervisor) | Specialists | Gate |
|---|---|---|---|---|---|
| W1 | Create flow: stories (post, ring, viewer, 24h), GP upload with 60 s check, POST media | cpo | director-of-product, fe-eng-manager, be-eng-manager | pm-stories, pm-gps, ux-designer-create, fe-stories, fe-create-upload, be-media-pipeline | qa-lead, appsec-lead |
| W2 | Drops and cosmetics (inventory, equip, reveal), G TOKEN change rules, onboarding (games, platforms) | cpo | director-of-product, fe-eng-manager | pm-drops-cosmetics, pm-onboarding, pm-profile-rotation, fe-profile, be-drops-ledger, be-auth-identity | qa-lead, brand-guardian |
| W3 | /control complete (stats, PRO tag approvals, suspend, unsuspend, ban, drop settings), player Report button, guidelines | coo | head-of-trust-safety, be-eng-manager | pm-admin-tools, policy-lead, fe-admin-panel, be-admin-api, be-moderation-service | appsec-lead, qa-lead |
| W4 | Skill score from Steam and Kaggle, Skilled vs Persistent badge, Steam link, next game pick, rivals and teammates, Ask an Expert | chief-data-officer | ds-lead, be-eng-manager | skill-score-scientist, skill-score-validator, data-engineer-steam, be-steam-integration, recsys-scientist, matchmaking-scientist, pm-next-game-expert | research-methodologist, privacy-counsel |
| W5 | CI, tests, security review, PWA, legal pages, help center | cto | platform-lead, qa-lead, appsec-lead | ci-engineer, qa-e2e-web, security-code-reviewer, mobile-shell-dev, privacy-counsel, terms-policies-counsel, help-center-writer | release-manager |
| W6 | Company readiness: GTM, community, support playbooks, T&S operations, academic mapping | coo, cmo | growth-lead, head-of-community, head-of-customer-success, academic-liaison | lifecycle-messaging, content-strategist, cs-manager, academic-report-writer | ceo |

## Constraints
- App UI English; reports to founders in Hebrew. Respect every decision in `org/STANDARDS.md`.
- Free tiers only. Never commit secrets (STEAM_API_KEY, ADMIN_PASSCODE only via env).
- Migrations: W1 = 0005, W2 = 0006, W3 = 0007, W4 = 0008. Server actions in each area's own `actions.ts`.

## Done criteria
- [ ] `npm run build` and lint pass, CI runs on every PR
- [ ] Migrations apply cleanly on a local Supabase
- [ ] Each workstream's flows work in a browser, with screenshots
- [ ] All gates in WORKFLOW.md signed in `org/tasks/2026-12-08-finish-gg/gates.md`
- [ ] Delivery report in Hebrew
