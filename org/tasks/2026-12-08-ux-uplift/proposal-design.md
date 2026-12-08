# UX Uplift: Design + UX Research proposal
**From:** Design (Noa Friedman CDO, Michal Zur, Assaf Klein, Reut Dror, Kobi Elkayam, Inbal Carmi) + UX Research (Yarden Gabay)
**Trigger:** Elisha, 08/12/2026: "There is no profile setup process at all, and the user experience is a bit boring."
**Evidence base:** 79 screenshots in `/mnt/project-files/gg-social/task1-screens/`, code in `src/` (read only), STANDARDS.md. No new user research yet; the findings below are a heuristic audit, not usability data.

## Verdict in one line
The look is premium, but the product is quiet: the new player never builds anything, never gets a score, and never sees GG react to them. "Every game. One rank." shows up as a dash (`—`) on almost every screen a new player sees.

## 1. Top 10 audit findings

| # | Finding | Screen / evidence | Severity |
|---|---|---|---|
| 1 | **No player setup exists.** Signup collects name, G TOKEN, email and password. /onboarding then asks for platforms, games and follows. Avatar, bio, main game, card style and Steam link never come up. Migration 0006 also backfilled `onboarded_at` for every existing account, so the founders never saw even this. | desktop-signup, desktop-onboarding*, `lib/onboarding.ts` | Critical |
| 2 | **The landing page breaks its own promise.** The CTA says "CREATE YOUR PLAYER CARD" and signup says "YOUR PLAYER CARD.", but no card appears anywhere in the flow. The right half of signup shows the same 3D props as landing. | desktop-landing, desktop-signup | High |
| 3 | **The core promise renders as an empty state.** The feed stat strip shows `SCORE — · RANK — · TOP —`. The player card shows an empty pink bar where the score should be. The profile score dial shows a grey `—`. The only way out is "Link Steam to get ranked.", and Steam linking lives only in /settings (`SteamLink.tsx`), never in onboarding. | desktop-feed, desktop-profile, mobile-profile | Critical |
| 4 | **Every player is a letter on a gradient.** "Q", "Z", "O": the dock, stories, ranks podium, Find, Match and Pings all show identical gradient orbs. Nobody looks like anybody, so the social graph feels synthetic. | desktop-find, desktop-ranks, desktop-match | High |
| 5 | **Onboarding is a form, not a moment.** The platform caps are dim initials ("ST", "PL", "XB") in matching teal. Games are plain text pills with no art. Selecting something produces no feedback beyond a colour swap. The floating dock and top nav stay visible, which invites leaving mid-flow. The last step is a flat list of 12 follow rows. | desktop-onboarding, -games, -players | High |
| 6 | **Settings is the real profile editor, and it comes from an older design.** Its italic mixed-case "Your player card" heading, square cut-corner inputs and empty BIO textarea break v4. No live preview of the card while editing. | desktop-settings vs desktop-profile | Medium |
| 7 | **Rewards are designed but starved.** The drop reveal is the best moment in the app, but a Common opens as a grey shield on a dark square. The locker's 25-dot progress row reads as all empty, even next to "50 gg counted". New players need 25 gg from others before their first drop, so day 1 has no reward at all. | desktop-locker-reveal-open, mobile-locker | High |
| 8 | **Social surfaces give no "why you".** Match says "Also plays Apex Legends · 3 shared games", with no score comparison, no rival delta and no head-to-head. Find "NEW ON GG" is a phone-book grid. Ranks has a podium but doesn't show where you would land. | desktop-match, desktop-find, desktop-ranks | Medium |
| 9 | **Tapping gives almost no feedback.** Motion is 9 CSS keyframes (`globals.css`: rise, fade-up, gg-burst, sheen…), with no shared transition language between screens. Follow, Ally, giving gg and publishing feel instant and silent. The story viewer has no gg or reply action at all. | desktop-story-viewer, `globals.css` | Medium |
| 10 | **Hierarchy repeats itself.** Every page opens with the same 160 px headline formula ("GOOD GAME, QA.", "FIND YOURS.", "MATCH UP.", "DROP IT.", "PINGS."). On mobile it pushes content below the fold: on mobile-pings the first ping starts at around 65% of the screen height. The page's real content comes second to a slogan. | mobile-pings, mobile-create, mobile-locker | Medium |

## 2. "Player Setup": the new first-run journey
**Principle:** the player card is on screen from step 1 and builds itself live as they choose. They leave with a finished, shareable card, not a filled-in form.
**Layout:** desktop splits the screen, with the steps on the left and a large holo card on the right. On mobile the card is pinned in the top 40% and the steps scroll under it. The dock and nav are hidden until the reveal. Each step has a single Frost CTA. Players can skip any step, but step 7 always runs.
**Routing:** `/setup` replaces /onboarding. It triggers right after email confirm (`auth/confirm` `next`), not only from /feed and /settings. Every account without a completed setup gets it once, including those backfilled by migration 0006 (backend sets a new `setup_completed_at`).

1. **CLAIM YOUR TAG.** The G TOKEN appears on the card with a typewriter effect as the player types. Availability shows as a cyan tick or a red shake. A display name preview appears in Saira 900 on the card. *Why it excites:* their name looks pro immediately. The signup form shrinks to email and password only.
2. **YOUR FACE.** Upload a photo, or pick one of 12 GG avatar marks (cosmetics-artist set), with a circle crop. The card avatar fills with a ring-draw animation. Skipping gives a generated mark, never a letter. *Why:* it fixes finding 4 at the source.
3. **YOUR SETUP.** Platforms as real bottle caps with brand colour. Each pick "pops" its cap onto the Rotation shelf strip under the card (spring motion and a click sound, sound off by default). *Why:* the player sees their shelf being built.
4. **YOUR GAMES.** A cover-art grid instead of text pills. The first pick asks "Main?" and becomes the card's MAIN badge and profile banner tint. *Why:* the card takes on the colours of their game.
5. **GET RANKED.** Link Steam here, with one button. While `/api/steam/sync` runs, a scanning animation sweeps the card's score area while the step lists the games it finds ("Found 214 h in Apex Legends…"). The score ring then counts up from 0 to the real score in JetBrains Mono, with "TOP 12%" landing last. Without Steam, the card shows "UNRANKED · LINK TO REVEAL" as a sealed holo slot rather than a dash. *Why:* this is the moment "One rank." becomes theirs.
6. **YOUR SQUAD.** A follow list of 6, each row showing the other player's score next to yours ("+42 above you", "rival"). Three are pre-selected. *Why:* it frames follows as competition, not a phone book.
7. **CARD REVEAL.** Full-screen, with the dock hidden. The card flips in with the holo sheen at full intensity and the first drop is granted on the spot (Welcome Cap, guaranteed Epic frame, equipped live). The step offers two CTAs: "SHARE CARD" (PNG/OG image) and "ENTER GG". *Why:* it ends on a reward and a brag, not on a list.

Target: under 90 seconds and under 8 taps for a player who skips the optional steps. Instrument each step for drop-off (product-analyst).

## 3. UX upgrades ranked by impact vs effort

| Rank | Upgrade | Impact | Effort | Owner (design → build) |
|---|---|---|---|---|
| 1 | Player Setup journey (§2), including retroactive trigger for backfilled accounts | Very high | L | ux-designer-profile + pm-onboarding → fe-auth-landing, fe-profile, be-schema-migrations |
| 2 | Steam link + live score reveal inside setup (step 5) | Very high | M | ux-designer-profile, motion-designer → be-steam-integration, fe-profile |
| 3 | Replace every `—` with a designed "sealed" unranked state and one CTA | High | S | ui-lead, ux-writer → fe-design-system |
| 4 | Generated avatar marks; never show a single letter again | High | S | cosmetics-artist → fe-design-system |
| 5 | Welcome drop: guaranteed first cosmetic at setup end, plus a "first gg" mini-drop | High | S | pm-drops-cosmetics → be-drops-ledger |
| 6 | Hide the dock and nav during setup and all full-screen moments | Medium | S | ux-lead → fe-design-system |
| 7 | Motion language v1: shared timing tokens, page transitions, follow/ally/gg/publish confirmations, reduced-motion fallbacks | High | M | motion-designer → fe-design-system |
| 8 | Settings → "Edit card": v4 styling with a live card preview beside the fields | Medium | M | ux-designer-profile, ui-lead → fe-profile |
| 9 | Game cover art everywhere games appear (onboarding, Ranks chips, Next Game Pick, GP chip) | High | M | ui-lead → fe-find-ranks, be-steam-integration (art source) |
| 10 | Score deltas on social surfaces: "+18 vs you" on Match, Find, follow rows and the Ranks "you would be #14" ghost row | High | M | ux-designer-social, skill-score-scientist → fe-find-ranks |
| 11 | Shareable player card image (OG/PNG export) | High | M | ui-lead, 3d-designer → fe-profile, growth referral-viral |
| 12 | Tame the headline formula: 160 px slogan only on Feed and Profile, compact 56 px titles elsewhere on mobile | Medium | S | ui-lead, ux-writer → fe-design-system |
| 13 | Rarity-graded drop reveals (Common gets colour and a sheen, Epic a burst, Legendary a full-screen holo flood) | Medium | M | motion-designer, cosmetics-artist → fe-design-system |
| 14 | Stories: gg tap and quick reply in the viewer | Medium | M | ux-designer-social → fe-stories |
| 15 | Empty-state kit: every list has a designed empty state that offers one action ("No pings yet: post your first GP") | Medium | S | ux-writer, ui-lead → fe-design-system |

Do first (one sprint): 3, 4, 5, 6, 12, 15 (all S), then 1 and 2 together.

## 4. Signature "wow" moments GG should own
1. **The Score Drop.** The first time a player's GG score lands: the ring sweeps, the number counts up, and "TOP x%" slams in with a single haptic and the holo sheen. It replays (short version) every time the score changes. Only GG can do this, because only GG has one rank across games. It should be as recognisable as a Spotify Wrapped reveal.
2. **The Living Card.** The player card is a physical object. It tilts with the pointer or gyro, its holo shifts with angle, it builds piece by piece in setup, and it wears its cosmetics. Long-press on any avatar anywhere flips out that player's card. It is GG's business card and its share unit.
3. **Cap Pop.** Bottle caps are GG's tactile signature: platforms snap onto the Rotation shelf, drops arrive as a sealed cap you twist open, and the gg button stamps a tiny cap on the post. One consistent physical metaphor, premium rather than childish. It is not an XP bar and not Arena HUD.

## Guardrails
- All motion respects `prefers-reduced-motion`; a reveal still informs as a static frame.
- English copy, glossary terms (G TOKEN, gg, drops, Rotation, PRO tag). Brand rules: Frost primary buttons, cyan for data, Saira 900 headings, circle avatars. Nothing here reintroduces XP bars, skewed chips or icon tab bars.
- Research next: a 5-player moderated test of the setup prototype (Yarden Gabay) before engineering starts. Success metric: % of new players who reach a visible score in session 1.
