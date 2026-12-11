# Design input (CDO + Design Director + Brand): 3 directions

Shared diagnosis from mob-30/31/11/13: the first 1,500px of Feed is greeting + FinishCard + stat strip. Profile shows the same FinishCard again. Gradient text appears on every page title, there are 6+ pill styles, and the header (PINGS / LOCKER) sits on top of a dock that already does navigation. All three directions below fix this through structure, not through a new skin.

## 1. QUIET CHROME: content at pixel zero
**Concept:** Remove every layer that is not content or the dock. The app becomes one dark surface with nothing in front of the posts.
**Why:** Founder wants premium minimal with lots of space. Today no post is visible on the first screen of Feed.
- **Feed:** No greeting and no header bar. The logo shrinks to a corner mark, and PINGS moves into the dock as a cyan dot on the avatar. Stories (circles) are the first row and the first post sits above the fold. FinishCard turns into a progress arc on your own story circle. Tap it to open a sheet with the 3 setup steps.
- **GP's:** Full-bleed video with no header and no glass-circle action buttons. Actions are bare JetBrains Mono counts on the right edge. Name and PRO go on one line at the bottom.
- **Profile:** FinishCard is gone (it lives only in the arc). Header is the circle avatar, a one-line name and the score, then content.
- **Find:** Drop the "FIND YOURS." hero. The search field moves to the top of the page and gets focus on open.
- **Brand:** No gradient text anywhere. Pink appears in two places: the logo and the score.
**Risks:** Setup completion may drop once the card is less visible (measure it). PINGS becomes harder to discover.

## 2. LOWER THIRD: a broadcast grammar
**Concept:** Every piece of content is full-bleed media with one shared broadcast-style overlay (a "lower third") that carries who, which game, which rank. No cards and no containers.
**Why:** GP's, ON AIR and the Ticker already feel like a broadcast. Players think of esports as TV, and one overlay component is cheaper than PostCard + PlayerCard + HoloCard.
- **Feed:** Posts run edge to edge with no rounded card boxes. Each has a lower third: avatar circle, name, game cap, rank in mono, and a 45° cut corner on the bar.
- **GP's:** The same lower third replaces the current stack of name, PRO and game pill. Motion: the bar wipes in left to right at 200ms on every clip.
- **Profile:** The hero is the player's best GP playing muted, with their lower third on top. Rotation caps sit below it.
- **Find:** Results are compact lower-third rows. Ranks tab is styled like a broadcast standings table.
- **Motion:** One entrance pattern used across the whole app (wipe + count-up).
**Risks:** Text-only POSTs need a typographic background treatment. Video cost and battery. It could start to feel like TikTok.

## 3. SIGNATURE: the pattern is the identity
**Concept:** Each player gets a small generated glyph built from their achievement pattern (Skilled vs Grinder, which genres, how fast they progress). It appears next to every name and replaces the badge pills.
**Why:** It shows the research thesis directly: pattern beats hours. Every surface makes the case for "one rank", and the mark is ownable and shareable without the score charts of B or the collectible card of C.
- **Feed:** The glyph sits beside the one-line name. Badges and pills are removed.
- **GP's:** The glyph pulses once in Laser Cyan when a clip shows a high-skill moment.
- **Profile:** One large glyph next to the avatar. Tap it to unfold the breakdown (reuses SkillBreakdown). No stat grid.
- **Find:** New "Plays like you" view. Players with similar glyphs feed opponent/ally matching and the next-game pick.
- **Brand:** Glyphs use Frost and Cyan only, on a 45° grid.
**Risks:** Only works if the data is real (Research/Data team must validate). It may read as abstract at first, so it needs a one-time explainer.

**Department pick:** 1 is the base layer for any choice. Combine it with 3 if Research confirms the pattern signal.
