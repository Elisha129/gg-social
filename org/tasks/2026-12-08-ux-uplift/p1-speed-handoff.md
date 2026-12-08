# Handoff: P1 Speed (skeletons, streaming header, feed waterfall, next/image, GP loading, optimistic UI, view transitions) from SPEED squad (fe-tech-lead with fe-performance, fe-feed, fe-gps-player, fe-pings, motion-designer, qa-performance) to qa-lead, qa-performance, LOOK and SETUP squads

- **Status:** done. Measured before/after against `next start` and the local Supabase. One known tradeoff is described below: React's Suspense reveal throttle.
- **What I did:**
  - **Skeletons (`loading.tsx`)** for `/feed`, `/u/[username]`, `/gps`, `/match`, `/search`, `/pings`, `/locker`, `/ask`. They use the v4 look: glass cards, circles for avatars, and a violet-to-cyan sheen. Each one shows the page's real static headline ("Pings.", "Find yours.", "Good game,"), so the screen means something at once and the headline becomes the LCP element. The skeletons carry `data-skeleton` and a `role=status` "Loading ..." label. Under reduced motion the sheen is off. Primitives are in `src/components/skeleton/Skeleton.tsx`.
  - **Header streaming:** `getPings()` is gone from the header. Before, it ran 2 sequential rounds, up to 6 queries and 200 post rows. The header now blocks only on the profile read for the dock avatar, which runs in parallel with AccountGate's. The Pings count and the drop badge stream in behind `<Suspense>`. The count is the new `countPingsToday()` in `src/lib/data.ts`: 4 head-only `count=exact` queries in one parallel round, using `posts!inner` embeds for gg and replies on my posts. It has the same 24 h rule and the same 30 cap as before. This also matters after every server action (gg, follow and so on), because `revalidatePath` re-renders the layout, so before this change each gg tap re-ran getPings.
  - **Feed waterfall** (`src/app/feed/page.tsx`): the critical path is now one parallel round (onboarding check, posts, games, my profile, ON AIR), then `hydratePosts`. Before it was 6 sequential rounds. `follows` is fetched only on the Following tab. Stories, the stat ticker and the desktop rail are separate async server components in `src/app/feed/parts.tsx`, each behind its own Suspense with a same-size fallback (`feed/skeletons.tsx`), so there is no layout shift. Ticker and rail share one per-request `cache()`d stats fetch. The onboarding redirect logic is unchanged: it is just evaluated inside the first `Promise.all`, and `redirect("/onboarding")` follows right after.
  - **next/image:** post images (`PostCard`, reserved 4:3 box, `sizes` matched to the card column, eager for the first 2), the profile GP grid (`fill` with 3-column `sizes`) and the blurred GP backdrop (`sizes="64px"`). The GP poster goes through `getImageProps` (an ~828 px frame). The helper `src/lib/img.ts` marks any URL outside `https://*.supabase.co` as `unoptimized`. Local Supabase (`http://127.0.0.1`) is blocked by the optimizer's private-IP rule; the helper avoids that without weakening `remotePatterns` or `dangerouslyAllowLocalIP`. `Avatar.tsx` was not touched.
  - **GpPlayer:** `preload="metadata"` plus the poster on every clip. The first GP gets `preload="auto"`. A look-ahead IntersectionObserver (one viewport of margin) switches the next GP to `auto` before you snap to it. The progress bar writes the `--p` CSS variable on a ref (`.gp-progress`, `scaleX` with a 260 ms linear transition), so there is no React state per `timeupdate` tick.
  - **Optimistic UI and confirmations (motion-designer timing tokens in `src/app/motion.css`):**
    - Ally (`useOptimistic`; the server answer replaces it, and it snaps back on error), Follow, and Locker Equip (with an error message) all show a 360 ms "confirm pop" with a cyan ring fade and a drawn check.
    - `navigator.vibrate(10)` via `src/lib/haptics.ts`. It works on Android, iOS ignores it, and it is off under reduced motion.
    - The pop restarts by alternating class names, so buttons are never remounted and keyboard focus is kept.
    - Comments: your reply appears at once as "You · sending" with a holo progress hairline, the server copy replaces it, and on error the text goes back into the box.
    - Post: an optimistic "Posting" card appears right under the composer, at the top of the feed.
    - The gg burst is unchanged.
  - **Pending links:** `src/components/LinkPending.tsx` uses `useLinkStatus` and is placed in the dock links and the header's Pings, Locker and Settings links. It is fixed size, always rendered, and lights up only after 100 ms, so there is no layout shift and no flash.
  - **View Transitions** (React 19.3 `<ViewTransition>`, Next 16.5):
    - Avatar morph: the first feed card per author (names must be unique) gets `avatar-<username>`. The profile skeleton, a client `loading.tsx` that reads `useParams`, holds a holo-ring placeholder with the same name. The tapped avatar flies into the header slot, and the real avatar then takes over (same name in `u/[username]/page.tsx`).
    - Tab crossfades on the feed, profile and GP's tabs, scoped to `<Link transitionTypes={["tab"]}>`.
    - `::view-transition { pointer-events: none }`, and all durations are 0 under reduced motion.
- **Where it is:** branch `p1/speed` (local commit, not pushed).
  - New: `src/app/{feed,u/[username],gps,match,search,pings,locker,ask}/loading.tsx`, `src/app/feed/{parts.tsx,skeletons.tsx}`, `src/app/motion.css`, `src/components/skeleton/Skeleton.tsx`, `src/components/LinkPending.tsx`, `src/lib/{img.ts,haptics.ts}`, `org/tasks/2026-12-08-ux-uplift/p1-speed-bench/` (bench scripts and raw JSON).
  - Changed: `src/components/{Header,PostCard,PostComposer,GpPlayer,AllyButton,FollowButton}.tsx`, `src/app/feed/page.tsx`, `src/app/gps/page.tsx`, `src/app/u/[username]/page.tsx`, `src/app/locker/LockerButtons.tsx`, `src/app/post/[id]/CommentForm.tsx`, `src/lib/data.ts` (added `countPingsToday`).
  - Small touches to other squads' areas: `src/app/globals.css` (one line, `@import "./motion.css";` after the tailwind import; all my CSS lives in `motion.css`) and `src/components/Dock.tsx` (LOOK owns the dock-hide logic; I only added `<LinkPending />` inside the 4 links and `relative` on the avatar link). No changes to `Avatar.tsx`, `AccountGate.tsx`, `layout.tsx`, auth, onboarding or settings.
- **How I checked it:**
  - `npm run lint` is clean, `npm run typecheck` passes, and `npx next build` passes.
  - Playwright against `next start -p 3303` with a test player (`speedqa`, created through the local auth admin API, data only), desktop 1440x900 and iPhone 14. No console errors or page errors.
  - Results: Follow flips in under 50 ms, and Ally shows "Requested" within 30 ms and persists after a reload. Both were then restored. An optimistic comment and post appear and hand over to the server copy; the test data was deleted afterwards. The first GP has `preload=auto` and `--p` updates. The avatar link navigates and the tabs crossfade.
  - Skeleton screenshots at a 700 ms DB delay show all 8 skeletons. `/locker` shows its skeleton on soft navigation, but on a hard load it flushes together with the shell because both need 2 rounds. Under reduced motion the sheen is `display:none`.
  - **Method:** local Supabase round trips are about 0 ms and hide waterfalls, so the app talked to Supabase through a delay proxy (`p1-speed-bench/delay-proxy.js`) that adds a fixed RTT per request: 40 ms (same region) and 100 ms (cross-region or mobile-like).
  - Median of 5 runs per route. Same build flags before and after; "before" is the unchanged `p1/speed` base (5e1583c). "Feedback" is the first sign the tap registered (URL commit, skeleton or pending shimmer). "Content" is when the real page replaces it.

  | 100 ms RTT, ms (before -> after) | TTFB | FCP | LCP |
  |---|---|---|---|
  | /feed desktop | 691 -> 160 | 876 -> 360 | 876 -> 360 |
  | /feed iPhone 14 | 675 -> 130 | 768 -> 228 | 768 -> 228 |
  | /u/[username] desktop | 381 -> 152 | 576 -> 372 | 576 -> 384 |
  | /u/[username] iPhone 14 | 359 -> 142 | 476 -> 280 | 476 -> **640** |
  | /gps desktop | 242 -> 139 | 632 -> 292 | 632 -> **792** |
  | /gps iPhone 14 | 234 -> 146 | 332 -> 276 | 332 -> **616** |
  | /pings, /search, /match, /locker, /ask (desktop range) | 233-242 -> 134-142 | 360-420 -> 288-348 | 360-420 -> 288-348 |

  | Soft nav from /feed, 100 ms RTT | first feedback | content |
  |---|---|---|
  | /gps | 266 -> 8 | 271 -> 361 |
  | /search | 275 -> 14 | 279 -> 357 |
  | /pings | 248 -> 7 | 260 -> 339 |
  | /locker | 188 -> 6 | 192 -> 354 |

  At 40 ms RTT: /feed TTFB is 352 -> 98 (desktop) and 310 -> 81 (iPhone), and /feed LCP is 532 -> 304 (desktop) and 412 -> 208 (iPhone). Soft-nav feedback is 121-150 -> 5-6, and content is 125-153 -> 331-344. Supabase requests per hard load are flat (/feed 21 -> 23, profile 24 -> 25). The win is in sequential rounds and streaming, not in query count. Raw JSON is in `p1-speed-bench/`.
- **What the next owner needs to know:**
  - **Known tradeoff: React's Suspense reveal throttle (~300 ms).** Once a fallback is shown, React (both client and Fizz SSR) does not reveal the content sooner than about 300 ms later. When the data is faster than that, content lands up to about 180 ms later than before (soft nav "content" above), and LCP moves later on `/gps` (poster) and `/u` (banner and name). The tap now gets visible feedback in under 15 ms instead of 190-275 ms. On real phones and networks the server time usually exceeds 300 ms, so the throttle is hidden there. All numbers stay far inside the budget (LCP < 2.5 s, first skeleton < 300 ms). If qa-performance wants LCP back on `/gps`, the option is to drop `gps/loading.tsx` (it has only 2 data rounds) and rely on the pending shimmer.
  - **No view transition on plain route changes or Suspense reveals, on purpose.** I first had a skeleton-exit and content-enter VT plus an unscoped tab crossfade. React holds the next commit while a view transition runs, which added ~200 ms to every navigation away from /feed. These were removed, and the tab crossfade is limited to the `tab` transition type. Keep new VTs typed or `default="none"`.
  - The avatar morph needs the destination skeleton to render in the same commit as the tap (it does, because `loading.tsx` is prefetched). Browser Back does not animate (Next/React skip VTs on popstate). Safari may differ; it is progressive only.
  - **SETUP squad:** when the onboarding check moves into the layout, delete the `needsOnboarding` entry from the first `Promise.all` in `feed/page.tsx` and the `if (onboarding) redirect(...)` line under it. Nothing else depends on it.
  - **LOOK squad:** the skeletons copy current headline sizes (`text-8xl sm:text-[140px]`, Locker `text-[64px] sm:text-[96px]`, feed hero). If you change page headline sizes, update the matching `loading.tsx` so the swap does not jump. Dock: my only change is `<LinkPending />` inside each Link (it needs `relative` on the Link).
  - The Pings badge still counts "today" (last 24 h), not unread. A real unread count needs the `pings` table or `pings_seen_at` from proposal section 4 (`be-realtime-notifications`).
  - **next/image on Vercel Hobby:** optimization has a monthly transformation quota. Post images, GP thumbnails and posters now count against it. Watch it in the Vercel usage tab; avatars are still raw `<img>` (`Avatar.tsx` is LOOK's).
  - Test data left in the local Supabase: auth user `speed-qa@gg.test` (profile `speedqa`, onboarded, follows 3 demo players). Bench scripts read the login from `GG_BENCH_EMAIL` and `GG_BENCH_PASSWORD`.
- **Gates still needed:** qa-performance on a Vercel preview with Lighthouse (Moto G Power profile) to confirm on a real network; qa-visual-a11y (reduced-motion pass, screen-reader check of the streamed Pings count, which now says "N new today"); qa-exploratory Safari pass for the view transitions; brand-guardian review of the confirm pop and sheen; qa-e2e-web regression of follow, ally, equip, comment and post.
