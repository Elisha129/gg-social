# Product input: 3 design directions (CPO + PMs + UX research)

Our read of the screens: the feed shows 0 posts above the fold (greeting, setup card, then a stats strip). Profile repeats the same setup card. Find opens on a big headline and a list of names with no reason to tap any of them. Our research features (match, next-game recommendation, Ask an expert, Skilled/Grinder) live on /match and /ask, and nothing in the dock leads there. The issue is structure, not skin.

## 1. "Content First, Ask Later"
**Concept:** Drop the setup block. The app opens on content, and we ask for each profile detail at the moment it is useful.
**Why:** Setup blocks on the first screen push content below the fold, and people learn to dismiss them. We showed the same card twice, which tells us we were patching onboarding friction with chrome.
- Feed: remove the greeting and FinishCard. The first screen is the Stories row, then the first POST. Score/rank shrinks to one line by the avatar.
- Feed/GP's: setup prompts appear inline, triggered by what the user does. Example: after you gg an Apex GP, you see "Play Apex? Add it to your Rotation" (1 tap).
- Profile: empty slots render as greyed placeholders inside the real layout, with no separate checklist.
- Find: the first search or SCOUT counts as the "Your squad" step.
- **Risk:** fewer users finish setup, so less score data. Track setup completion over 7 days against today's numbers.

## 2. "Game Rooms"
**Concept:** Each game becomes a place you visit, and the IA is organised around games, not people.
**Why:** The product promise is cross-game ("Every game. One rank."), but no screen lets you be inside a game. Players think in games first.
- Find: the Games tab becomes the default. Tapping a game opens its Room with Top GP's, Ranks, Players to ALLY and Ask an expert.
- GP's: the header switcher goes from For You / Following to For You / your Rotation games (swipe between them).
- Feed: posts are grouped under a small game label (no cover-art cards, which A already showed).
- Profile: the Rotation bottle caps are the navigation. Tapping a cap filters the profile to that game's clips and score.
- **Risk:** splits a small early user base across rooms, so rooms look empty. Launch only rooms that have 20+ active players.

## 3. "Proof & Match"
**Concept:** Find becomes the screen where the research question answers itself: who to play with, what to play next, who to ask.
**Why:** The skill score only matters if it helps you decide something. Today it is a number in a strip.
- Find: three stacked answers replace the name list: "Allies for you", "Your next game", "Ask someone Skilled". Each has a one-line reason ("Skilled in 3 tactical shooters like you").
- Profile: under the name, a "proof" row lists the 3 achievements that drive the score, with the Skilled/Grinder badge explained ("rare achievements, few hours"). Not a chart, so it is not B.
- GP's: a small "Match" action on the clip opens ALLY/opponent options for that player.
- Feed: one inline "Your next game" card a day, with its reason.
- Dock: unchanged. Find becomes worth tapping.
- **Risk:** depends on recommendation quality, and weak matches damage trust. Show the reason every time and let users dismiss it. Needs Data sign-off on the match logic.

**Product recommendation:** do #1 in any case, since it is the floor. Pair it with #3, which ties the design to the research question. #2 is a bigger IA bet, better suited to the next quarter.
