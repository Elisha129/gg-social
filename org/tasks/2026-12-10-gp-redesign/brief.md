# Task Brief: GP viewer redesign (size M)
Founder ask (10/12/2026): redesign the GP (short gameplay video, max 60s, vertical snap feed) viewing experience.
Must-haves from the founder:
1. Double-tap on the video gives it a "gg" (the like), with an interactive animation.
2. Caption/text must NOT sit on top of the video (today the caption block is absolutely positioned bottom-28 left-4 right-20 over the clip with a gradient, and it covers in-game HUD and burned-in text).
3. A general redesign of the GP UX/UI.
Current code: src/app/gps/page.tsx (snap sections, tabs "For you"/"Scouting", right rail: avatar, gg LikeButton, replies, views, Report; caption overlay) and src/components/GpPlayer.tsx (tap = pause, cyan progress line, preload look-ahead, muted autoplay).
Brand: dark Void #08070F, Surface #1A1530, Frost text, Laser Cyan #19E6FF for data, GG Pink #FF2E88 for logo + one key number; Saira 900 condensed uppercase headings, JetBrains Mono numbers; 45-degree cut corners; floating dock nav (FEED/GP'S/FIND/ME). Terms: gg = like, Scout = follow, PRO tag, Pings = notifications, G TOKEN = username. App UI in English.
Output: the department's proposed improvements, each one line: `P0|P1|P2 — title — what and why (max 25 words)`. P0 = must ship in this redesign. Don't write files, don't change code. Reply in English, max 6 items, no preamble.
