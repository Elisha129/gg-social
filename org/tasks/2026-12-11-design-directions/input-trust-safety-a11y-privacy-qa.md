# Input: Trust & Safety + Accessibility + Privacy + QA

Checked against the tokens: Muted on Void is about 8:1 and on Surface about 7:1, so the colours pass. What fails is how they are used: letter-spaced mono at roughly 11px, gradient text, captions on GP's with no scrim, Frost on Pink at about 3:1, and rank (#5, TOP 16.7%) shown as a scoreboard on the home feed.

## 1. "Quiet Rank": the score lives on a detail page, not on the home screen
**Concept:** The feed is about people and play. Score and rank are one tap away, on a calm "How I play" page that explains them.
**Why:** Showing a public rank above the content invites comparison anxiety, smurfing and brigading, and it carries the most risk for minors (DSA Art. 28, UK AADC). It also frees the first screen, which fixes the founder's "chrome before content" pain.
- **Feed:** remove the SCORE / RANK / TOP strip. The first post sits right under the header. A single dismissible "Finish your card" line replaces the card block.
- **Profile:** the one-line name sits beside the avatar. The first visible stat is the Skilled/Grinder badge, not a #rank. Rank shows as a band ("Top 20%") with a "How is this calculated?" link.
- **Find > Ranks:** show nearby bands instead of a global leaderboard. Users under 18 are left out of public leaderboards by default.
- **Risk:** less of a competitive hook. Mitigate by showing personal progress ("+12 vs last month") instead of standing against others.

## 2. "Clear Lens": controls you can see, inside the content
**Concept:** Each surface shows who can see something and what you can do about it, in the same Saira and 45° visual language, not hidden behind a "…" menu.
**Why:** Users who can see privacy and safety controls report more and leave less. The GP's REPORT label is the right model; repeat it everywhere.
- **Create (+):** a visible audience chip (PUBLIC / SCOUTS / ALLIES) before you post. Hours played and age stay private and are shown with a lock tag, as in direction B setup.
- **Profile (other user):** SCOUT, ALLY and a labelled "⋯ SAFETY" button. Inside it: BLOCK, MUTE, REPORT and RESTRICT DMs. Block works in one tap with undo, and the other person is not told.
- **GP's:** keep the text labels under the action buttons. Put a 40% Void gradient scrim under the caption and side rail so text passes 4.5:1 on any video.
- **Pings:** a "Who can ping me" control at the top of the list, not buried in settings.
- **Risk:** more chrome. Mitigate by using labels only, in Muted, and keeping a single visual weight.

## 3. "Calm Motion": a legibility-first, accessible-by-default system
**Concept:** Premium means readable. Set rules for type and motion, and build QA tests for them into the components.
**Why:** Gamers include low-vision, photosensitive and colour-blind users. Glow, gradients and autoplay are the main risks.
- **Type floor:** mono text is at least 13px with tracking of 0.08em or less. Pixelify is for decoration only, never data. Replace gradient text with solid Frost plus one Pink number.
- **Reduced motion:** honour `prefers-reduced-motion`. GP's don't autoplay (they show a poster and a play button). The ticker, drop and holo shimmer stop moving. No flashes faster than 3 per second (WCAG 2.3.1). Add an in-app MOTION toggle in Locker settings.
- **Pink CTA:** the "+" stays an icon. For any Pink button with text, use Void text (about 6:1) instead of Frost (about 3:1).
- **Rarity and state:** never shown by colour alone. Add a label or shape (cut corner = PRO, ring = ON AIR).
- **QA:** axe and Playwright contrast checks on Feed, GP's, Profile and Find. Focus rings visible on the dark background. Dock targets at least 44px. Screen-reader names for gg, SCOUT and ALLY.
- **Risk:** feels less "alive". Allow motion only when the user starts it (tap, hold).

**Launch gate:** Directions 1 and 2 need a T&S readiness sign-off. Leaving minors out of rank by default needs General Counsel review.
