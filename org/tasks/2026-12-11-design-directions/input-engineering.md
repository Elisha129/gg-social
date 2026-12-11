# Input: Engineering (Mobile Lead + Frontend + CTO view)

**What we saw in the screens and code:** On a 390px phone, the greeting, FinishCard and stat strip take up about 85% of the first Feed screen. Pings and Locker sit in the top bar, which is the hardest place to reach with a thumb on a 6"+ phone. GP's still shows that top bar. The `.glass` style (`backdrop-blur-xl`) is used in about 40 files, including list rows that scroll. Those rows sit over a fixed background of aurora gradients, a grid and SVG noise. On mid-range Android this is our biggest risk of stutter (jank).

## 1. Bottom Up (reach-first layout)
**Concept:** Everything you tap lives in the bottom 40% of the screen. The top is for reading.
**Why:** Players use GG one-handed, often with a controller nearby. Top-corner targets are the slowest to reach.
- **Feed:** Drop the greeting. The screen opens on Stories, then posts. "Finish your card" becomes a progress ring on the dock avatar. Tapping it opens a bottom sheet with the steps.
- **Header:** Shrink it to the logo only. Pings become a badge on the dock avatar. Locker moves into the avatar sheet.
- **Find:** Put the search field just above the dock, and have it rise with the keyboard. The PLAYERS / GAMES / RANKS tabs sit right under it.
- **GP's:** Hide the header and use the full height. Shrink the action rail to 3 smaller buttons, lower right. Move REPORT into a "..." sheet.
- **Profile:** On scroll, the hero collapses into a one-line sticky name bar. SCOUT and ALLY stay pinned above the dock.
**Cost:** Low to medium. It is mostly layout work, and Dock and HideChrome already exist.
**Risk:** The avatar has to carry more (the ring and the badge), so it must stay readable.

## 2. Native Feel (sheets and gestures instead of page loads)
**Concept:** The installed PWA behaves like a real app. Things open as sheets with shared transitions, not full page loads.
**Why:** People decide whether something is a "real app" by its gestures. These patterns also carry over directly to the later Expo app.
- Comments, Pings, Locker and Ask open as draggable bottom sheets on top of the current screen, so the feed keeps its scroll position.
- Tapping an avatar animates it into the profile hero. A GP thumbnail expands into the player.
- Pull down on Feed to refresh. The pull also shows a quick peek at your score and rank, which replaces the stat strip.
- Double-tap a GP to gg it. Long-press a player row for quick SCOUT / ALLY.
- Swipe back from the screen edge on detail pages (Android only, because on iOS it clashes with the system back swipe).
**Cost:** Medium to high. It needs sheet and gesture code, intercepting routes so pages can open as sheets, and heavy cross-browser QA.
**Risk:** Users may not discover the gestures, and some can clash with OS gestures. Every gesture also needs a visible button.

## 3. Quiet Chrome (visuals with a performance budget)
**Concept:** Solid surfaces, one glow per screen, and motion only for rewards.
**Why:** Blur and stacked gradients cost frames and battery on the phones most players own. "Premium minimal" is also the founder's stated taste.
- Keep glass only on floating layers (the dock and sheets). Cards and rows become solid Surface #1A1530 with a thin Line border.
- Remove gradient text. Headings in Frost, and pink only on the one key number.
- **Find:** Rows become flat items with dividers instead of cards. That fits about twice as many above the fold.
- Merge the aurora, grid and noise background into one static image.
- Save glow and burst animations for gg, Drops and ON AIR.
**Cost:** Low. It is mostly CSS and token changes, and the gain is measurable (INP and frame rate on a mid-range Android phone).
**Risk:** It can look flat. Type and spacing have to carry the premium feel.

**Engineering recommendation:** Ship 3 whatever direction wins, because it is cheap and it lowers risk. 1 gives the most value per effort. 2 is where we should aim for the Expo phase, and we can start it with sheets for comments and Pings.
