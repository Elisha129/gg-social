# Input: Data/Research (CDO + DS Lead)

Lens: the score is our product's core claim. A design is only good if a player can see why their number is what it is, how sure we are, and what would change it. Today the feed shows "SCORE 666 · RANK #5 · TOP 16.7%" with no basis. On a small seeded population that percentile is noise dressed up as precision. A, B and C all made the number bigger. None of them made it explainable.

## 1. "Receipts": every number opens its evidence
**Concept:** Numbers stay small and quiet, and any score, badge or rank opens a bottom sheet with plain-English reasons.
**Why:** Players trust a rank they can audit (they argue about MMR because it is opaque). Our research claim (pattern beats hours) needs to be visible, not asserted.
- **Profile:** a one-line name row with a small mono score. Tapping it opens "Why 847": the top 3 drivers ("Rare achievements in 3 of 4 games", "Fast completion vs. median"), the data sources (Steam / Kaggle) and when it was last updated.
- **Skilled vs Grinder:** shown as a sentence ("Gets results with fewer hours than 80% of similar players"), not a pill. Grinder is framed neutrally.
- **Feed:** the greeting and "Finish your card" go. Content starts at the top. A single line ("Your score moved +12: new rare achievement in Elden Ring") appears only when there is a reason.
- **Find/Match:** each suggested ally shows one "why" line ("Similar achievement pattern, different main game").
**Risks:** explanations need per-feature attribution from the model (DS work), and the copy must pass privacy review so it does not reveal hours that players marked private.

## 2. "Honest Range": uncertainty as a visual material
**Concept:** Scores render as a value with a band, and the band narrows as evidence grows. Low-data players see "Calibrating" instead of a fake-precise rank.
**Why:** Most new users have 1-2 linked games. A hard number then embarrasses us when it jumps. Showing the range is also academically defensible, which matters for the Ruppin report.
- **Profile:** "820-870" shown as a thin cyan band. Linking a game visibly tightens it. This replaces the "Finish your card" nag with a reason to connect data.
- **Ranks/Find:** percentiles are hidden below a minimum cohort size (we will set N). Ties within the band read as "Top 10-15%" rather than "#5".
- **Recommendations:** "Likely strong fit" or "Uncertain fit" levels, never a fake 93% match.
- **GP's:** no score overlay on clips. Skill is not judged from 60 seconds.
**Risks:** a range can feel less "competitive" to some players, so A/B test it against the hard number. Pink stays for the one key number, the midpoint.

## 3. "Pattern, not hours": the profile as a skill fingerprint
**Concept:** The profile hero is a compact per-game achievement fingerprint (rarity × speed, one row per game in the Rotation) instead of cover art or a card.
**Why:** It makes our research question the visual identity: two players with equal hours look different. This sets GG apart from tracker apps.
- **Profile:** a small dot-strip per bottle-cap game, with dot size for rarity and position for time-to-unlock against the median.
- **Find:** "Players like you" is ranked by fingerprint similarity, with a toggle to explain the match.
- **Next-game recommendation:** "Your pattern in Hades predicts Dead Cells", showing the shared traits.
- **Feed:** posts carry no score chips.
**Risks:** it can read as a chart (the founder rejected B "Console"), so keep it a single minimal strip, not tiles. It also depends on achievement data coverage outside Steam.

**Non-negotiable for any direction:** no claim that skill "predicts success" appears in the UI until our validation result is approved. Until then the copy says "pattern" and not "prediction".
