# Blank Slate: Engineering (Mobile Lead + Frontend + CTO lens)

## STICK
**Metaphor:** You move through GG like a game camera: one analog stick under your thumb pulls you from the play, to the people, to you.

**Navigation:** No dock, no tabs. One object: the GG grip, a 56px disc with a 45° cut, floating where your thumb rests (mirrored for left-handed players). Drag up to pull the camera back a layer (PLAY, then PEOPLE, then YOU), down to push in, sideways to move within a layer. While you drag, the layer name shows in Saira 900 along the path, with a haptic tick at each stop. Tap the grip for a plain text list (PLAY / PEOPLE / FIND / YOU). Every gesture has a tap option.

**Home (PLAY):** A GP fills the screen with no chrome. Pull back and it shrinks to a tile on a plane tilted 8°. The brand's purple grid becomes the floor, and posts and clips from players you SCOUT sit on it.

**A GP:** Full bleed. Double-tap to gg. The creator's rank appears in pink JetBrains Mono only while your thumb is on the grip.

**Profile (YOU):** A tall Surface column with a cut top and one pink rank number at 96pt. Skilled shows as sharp facets, Grinder as layered strata. Drag sideways to turn it: each face is one Rotation game with its bottle-cap patch. Press and hold to SCOUT, keep holding to ALLY.

**Signature interaction:** Pull back, and the clip you were watching shrinks into its place on the grid among everyone else's.

**Why players love it:** It feels like a controller: one thumb does everything, and places stay where you left them.

**Performance:** One CSS 3D plane, only transform and opacity, no WebGL, no blur. Reduced motion switches to crossfades.

**Biggest risk:** Players may not find it, or may see it as a gimmick. Screen readers need a flat mode. iOS PWAs get no haptics until Expo.

**Backup: SCOPE.** One stream you pinch between three zoom levels: clip, match, season. Pinch out to see a player's whole career as one strip.
