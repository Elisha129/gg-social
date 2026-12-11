# Task Brief: 3 new design improvement directions (11/12/2026)

Founder ask (Hebrew, paraphrased): "Gather the whole company, let's think how we improve the design, bring me 3 directions."

## Context
- App: GG social network for gamers, one skill score across games/platforms. Tagline "Every game. One rank."
- Research question: does a player's achievement pattern predict success in a new game beyond hours played? Features: "Skilled" vs "Grinder" badge, next-game recommendation, opponent/ally matching, ranks, Ask an expert.
- Repo: Next.js 16 + Supabase. Components in src/components (Dock, PostCard, PlayerCard, HoloCard, BottleCap, ScoreRing, SkillBreakdown, StoriesRow, GpPlayer, OnAir, FinishCard, Ticker...). Pages in src/app (feed, gps, create, search/find, u/[username] profile, pings, locker, match, setup, ask, onair, control=admin).
- Vocabulary (keep): GP's (60s gameplay clips, vertical feed), POSTs, Stories (name TBD), G TOKEN (username), SCOUT (=follow), ALLY (connect), ON AIR (live link), Pings (notifications), Locker (cosmetics), Rotation (game shelf with bottle-cap patches), PRO tag, gg (like), Drops every 25 gg received, rarity 80/19/1.
- App UI is ENGLISH.

## Brand Book 3.0
Void #08070F + faint purple grid #8B3DFF, Surface #1A1530, Line #2C2550, Frost #F4F2FF, Muted #A7A1C7, GG Pink #FF2E88 (logo + one key number), Laser Cyan #19E6FF for data. Fonts: Saira (Latin, headings 900 condensed uppercase), Rubik (Hebrew), JetBrains Mono (numbers), Pixelify Sans. Shapes: 45° cut corner, chat bubble with 45° tail. Founder allowed going beyond brand limits for polish (glow/gradient/motion OK in-app).

## Settled founder taste
- Likes: premium minimal dark, lots of space, Nike-style bold Saira 900 condensed uppercase headings, floating dock with TEXT labels (FEED / GP'S / + / FIND / avatar), circle avatars and stories, bottle-cap patches, one-line name beside avatar.
- Rejected: "Arena HUD" (XP bars, skewed chips) too flashy/childish; icon tab bar (looks like other networks); bubble-shaped stories; giant stacked name.

## Already shown and NOT chosen (do not rehash)
- A "Poster": huge type, cover-art cards, giant pink score.
- B "Console": dashboard tiles, score ring, charts, segmented controls.
- C "Deck": collectible gradient player card, caps everywhere, drop progress.
Images in this folder: direction-A/B/C.png. Current app: mob-30/31/11/13*.png.

## Current pain (from screens)
Feed top is dominated by a giant greeting + "Finish your card" block; content starts below the fold. Profile hero repeats the same block. Gradient pink-to-cyan text, many pills. Lots of chrome before content.

## Deliverable from each department
2-3 concrete, distinct ideas for how the DESIGN/UX could improve: name, one-line concept, why (user/evidence), 3-5 concrete changes on Feed / GP's / Profile / Find, risks. Must be structurally different from A/B/C (not just a new skin). Keep it under 500 words. Write it to org/tasks/2026-12-11-design-directions/input-<your-role>.md and return the same text.
