import type { Metadata } from "next";
import Link from "next/link";
import { FinishCard } from "@/components/FinishCard";
import { PostCard } from "@/components/PostCard";
import { Suspense, ViewTransition } from "react";
import { PostComposer } from "@/components/PostComposer";
import { filterFeed, hydratePosts, PROFILE_LITE, STATUS_REASON, statusReason } from "@/lib/data";
import { onAirCutoff } from "@/lib/onair";
import { Avatar } from "@/components/Avatar";
import { EmptyState } from "@/components/EmptyState";
import { createClient, getUserId } from "@/lib/supabase/server";
import type { FeedPost, ProfileLite } from "@/lib/types";
import { FeedRail, FeedStories, FeedTicker } from "./parts";
import { RailSkeleton, StoriesSkeleton, TickerSkeleton } from "./skeletons";
import { CaughtUpLine, NewSincePill } from "@/components/ux/CaughtUp";
import { Fragment } from "react";

export const metadata: Metadata = { title: "Feed" };

export default async function FeedPage({ searchParams }: PageProps<"/feed">) {
  const sp = await searchParams;
  const tab = sp.tab === "following" ? "following" : "all";
  const compose = sp.compose === "1";
  const me = await getUserId();
  const supabase = await createClient();

  // Critical path for the post list: one parallel round, then hydratePosts. Everything
  // else (stories, ticker, rail) streams in behind its own Suspense boundary below.
  const postsQuery = async () => {
    let query = supabase.from("post_feed").select("*").eq("kind", "post").order("created_at", { ascending: false }).limit(50);
    if (tab === "following" && me) {
      const { data: f } = await supabase.from("follows").select("following_id").eq("follower_id", me);
      query = query.in("author_id", [me, ...(f ?? []).map((r) => r.following_id as string)]);
    }
    return query;
  };
  const [{ data: rows }, { data: games }, { data: mine }, { data: onAir }] = await Promise.all([
    postsQuery(),
    supabase.from("games").select("id, name").order("name"),
    supabase.from("profiles").select(`${PROFILE_LITE}, status, steam_id64, ${STATUS_REASON}`).eq("id", me ?? "").maybeSingle(),
    supabase.from("profiles").select(`${PROFILE_LITE}, on_air_title`).gt("on_air_since", onAirCutoff()).not("on_air_url", "is", null).order("on_air_since", { ascending: false }).limit(12),
  ]);
  const live = (onAir ?? []) as (ProfileLite & { on_air_title: string | null })[];
  const blocked = mine && mine.status !== "active";
  const posts = await hydratePosts(supabase, await filterFeed(supabase, (rows ?? []) as FeedPost[], me), me);
  const first = (mine?.display_name ?? "player").split(" ")[0];
  // The first card per author carries the avatar view transition name (names must be unique).
  const seenAuthors = new Set<string>();

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,640px)_330px] lg:justify-center">
      <div className="min-w-0">
        {/* Greeting hero */}
        <section className="reveal relative mb-6">
          <p className="eyebrow flex items-center gap-2">
            <span className="live-dot size-1.5 rounded-full bg-cyan shadow-[0_0_10px_rgb(25_230_255/.9)]" />
            Season 1 · live
          </p>
          <h1 className="type-poster mt-3 text-[64px] sm:text-[96px]">
            Good game,
            <br />
            <span className="text-holo">{first}.</span>
          </h1>
        </section>
        {me && <FinishCard supabase={supabase} />}
        <Suspense
          fallback={
            <div className="-mx-4 mb-6 sm:mx-0">
              <TickerSkeleton />
            </div>
          }
        >
          <FeedTicker me={me} steamLinked={Boolean(mine?.steam_id64)} />
        </Suspense>

        {live.length > 0 && (
          <section className="mb-6">
            <div className="mb-3 flex items-center justify-between">
              <p className="flex items-center gap-2 font-mono text-xs font-bold tracking-[0.2em] text-pink uppercase">
                <span className="live-dot size-1.5 rounded-full bg-pink shadow-[0_0_10px_#ff2e88]" />
                On air · {live.length}
              </p>
              <Link href="/onair" className="eyebrow hover:text-frost">All →</Link>
            </div>
            <ul className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 sm:mx-0 sm:px-0">
              {live.map((p) => (
                <li key={p.id} className="shrink-0">
                  <Link href={`/u/${p.username}`} data-spot className="glass press flex w-64 items-center gap-3 rounded-[22px] p-3 ring-1 ring-pink/30">
                    <span className="relative">
                      <Avatar profile={p} size="lg" ring="story" />
                      <span className="onair-tag absolute -bottom-1.5 left-1/2 -translate-x-1/2 scale-90">Live</span>
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-frost">{p.display_name}</span>
                      <span className="block truncate text-xs text-muted">{p.on_air_title ?? "Live now"}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <Suspense fallback={<StoriesSkeleton />}>
          <FeedStories me={me} mine={(mine as ProfileLite | null) ?? null} />
        </Suspense>

        <div className="sticky top-14 z-10 -mx-4 mb-4 flex items-center gap-1 bg-void/70 px-4 py-3 backdrop-blur-xl sm:mx-0 sm:rounded-full sm:px-1.5" role="tablist">
          {(["all", "following"] as const).map((t) => (
            <Link
              key={t}
              href={t === "all" ? "/feed" : "/feed?tab=following"}
              transitionTypes={["tab"]}
              role="tab"
              aria-selected={tab === t}
              className={`press rounded-full px-5 py-2.5 font-display text-sm font-black tracking-[0.1em] uppercase transition-colors ${
                tab === t ? "bg-frost text-void shadow-[0_0_24px_rgb(244_242_255/.25)]" : "text-muted hover:text-frost"
              }`}
            >
              {t === "all" ? "For you" : "Scouting"}
            </Link>
          ))}
          <span className="ms-auto hidden font-mono text-[11px] tracking-[0.18em] text-muted uppercase sm:block sm:pr-4">{posts.length} posts</span>
        </div>

        <div className="space-y-3">
          {blocked ? (
            <div className="glass space-y-1 rounded-[22px] p-5" role="status">
              <p className="eyebrow text-cyan">{mine.status === "banned" ? "Account banned" : "Account suspended"}</p>
              <p className="text-sm">
                You can browse, but you cannot post, comment, give gg or follow
                {statusReason(mine) ? ` · Reason: ${statusReason(mine)}` : ""}.
              </p>
            </div>
          ) : (
            <PostComposer games={games ?? []} me={(mine as ProfileLite | null) ?? null} autoFocus={compose} />
          )}

          {/* Tab switch = same place, different content: crossfade, only for links typed "tab". */}
          <ViewTransition key={tab} name="feed-list" enter={{ tab: "tab-swap", default: "none" }} exit={{ tab: "tab-swap", default: "none" }} share={{ tab: "tab-swap", default: "none" }} default="none">
            <div className="space-y-3">
              {posts.length === 0 ? (
                tab === "following" ? (
                  <EmptyState
                    icon="feed"
                    title="Your feed is quiet."
                    body="Scout 3 players to fill it. Their posts land here first."
                    action={{ href: "/search", label: "Find players" }}
                  />
                ) : (
                  <EmptyState icon="post" title="No posts yet." body="Be the first. Post a win, a tip or a take." action={{ href: "/create?type=post", label: "Write a post" }} />
                )
              ) : (
                <>
                  <NewSincePill times={posts.map((p) => p.created_at)} />
                  {posts.map((p, i) => {
                    const morph = Boolean(p.author) && !seenAuthors.has(p.author_id);
                    if (morph) seenAuthors.add(p.author_id);
                    return (
                      <Fragment key={p.id}>
                        {i > 0 && <CaughtUpLine above={posts[i - 1].created_at} below={p.created_at} />}
                        <PostCard post={p} myId={me} index={i} avatarTransition={morph} />
                      </Fragment>
                    );
                  })}
                </>
              )}
            </div>
          </ViewTransition>
        </div>
      </div>

      {me && mine && (
        <Suspense fallback={<RailSkeleton />}>
          <FeedRail me={me} mine={mine as ProfileLite} steamLinked={Boolean(mine.steam_id64)} />
        </Suspense>
      )}
    </div>
  );
}
