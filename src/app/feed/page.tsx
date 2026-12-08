import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PostCard } from "@/components/PostCard";
import { PostComposer } from "@/components/PostComposer";
import { RightRail } from "@/components/RightRail";
import { StoriesRow } from "@/components/StoriesRow";
import { Ticker } from "@/components/Ticker";
import { getDropProgress, getScores, hydratePosts, PROFILE_LITE } from "@/lib/data";
import { needsOnboarding } from "@/lib/onboarding";
import { onAirCutoff } from "@/lib/onair";
import { Avatar } from "@/components/Avatar";
import { createClient, getUserId } from "@/lib/supabase/server";
import type { FeedPost, ProfileLite } from "@/lib/types";

export const metadata: Metadata = { title: "Feed" };

export default async function FeedPage({ searchParams }: PageProps<"/feed">) {
  const sp = await searchParams;
  const tab = sp.tab === "following" ? "following" : "all";
  const compose = sp.compose === "1";
  const me = await getUserId();
  const supabase = await createClient();
  if (me && (await needsOnboarding(supabase, me))) redirect("/onboarding");

  const { data: f } = me ? await supabase.from("follows").select("following_id").eq("follower_id", me) : { data: [] };
  const followingIds = (f ?? []).map((r) => r.following_id as string);

  let query = supabase.from("post_feed").select("*").eq("kind", "post").order("created_at", { ascending: false }).limit(50);
  if (tab === "following" && me) query = query.in("author_id", [me, ...followingIds]);

  const [{ data: rows }, { data: games }, { data: mine }, { data: stories }, scores, drop, { data: tagged }, { data: onAir }] = await Promise.all([
    query,
    supabase.from("games").select("id, name").order("name"),
    supabase.from("profiles").select(`${PROFILE_LITE}, status, status_reason`).eq("id", me ?? "").maybeSingle(),
    supabase.from("post_feed").select("id, author_id").eq("kind", "story").gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false }).limit(60),
    getScores(supabase),
    me ? getDropProgress(supabase, me) : Promise.resolve({ total: 0, per: 25, into: 0, left: 25 }),
    supabase.from("post_feed").select("game_id").not("game_id", "is", null).order("created_at", { ascending: false }).limit(200),
    supabase.from("profiles").select(`${PROFILE_LITE}, on_air_title`).gt("on_air_since", onAirCutoff()).not("on_air_url", "is", null).order("on_air_since", { ascending: false }).limit(12),
  ]);
  const live = (onAir ?? []) as (ProfileLite & { on_air_title: string | null })[];
  const blocked = mine && mine.status !== "active";
  const posts = await hydratePosts(supabase, (rows ?? []) as FeedPost[], me);

  // Stories tray
  const storyAuthors = [...new Set((stories ?? []).map((s) => s.author_id as string))].filter((id) => id !== me);
  const ranked = [...scores.entries()].sort((a, b) => b[1].score - a[1].score);
  const topIds = ranked.slice(0, 5).map(([id]) => id);
  const [{ data: people }, { data: views }] = await Promise.all([
    supabase.from("profiles").select(PROFILE_LITE).in("id", [...new Set([...storyAuthors, ...topIds])]),
    me && stories?.length ? supabase.from("post_views").select("post_id").eq("profile_id", me).in("post_id", stories.map((s) => s.id)) : Promise.resolve({ data: [] as { post_id: number }[] }),
  ]);
  const pmap = new Map(((people ?? []) as ProfileLite[]).map((p) => [p.id, p]));
  const seenIds = new Set((views ?? []).map((v) => v.post_id));
  const tray = storyAuthors
    .map((id) => pmap.get(id))
    .filter((p): p is ProfileLite => Boolean(p))
    .map((p) => ({ profile: p, seen: (stories ?? []).filter((s) => s.author_id === p.id).every((s) => seenIds.has(s.id)) }))
    .sort((a, b) => Number(a.seen) - Number(b.seen));

  const myScore = me ? scores.get(me) : undefined;
  const myRank = me ? ranked.findIndex(([id]) => id === me) + 1 || null : null;
  const counts = new Map<number, number>();
  for (const r of tagged ?? []) counts.set(r.game_id, (counts.get(r.game_id) ?? 0) + 1);
  const gname = new Map((games ?? []).map((g) => [g.id, g.name]));
  const hot = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([id, n]) => ({ id, n, name: gname.get(id) ?? "" }));
  const first = (mine?.display_name ?? "player").split(" ")[0];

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
        <div className="-mx-4 mb-6 sm:mx-0">
          <Ticker
            items={[
              { k: "GG score", v: myScore ? String(Math.round(myScore.score)) : "—", hot: true },
              { k: "Rank", v: myRank ? `#${myRank}` : "—" },
              { k: "Top", v: myScore?.percentile != null ? `${(100 - myScore.percentile).toFixed(1)}%` : "—" },
              { k: "Next drop", v: `${drop.into}/${drop.per} gg` },
              { k: "Players online", v: String(pmap.size + 3) },
              { k: "Hot", v: hot[0]?.name ?? "—" },
            ]}
          />
        </div>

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

        <StoriesRow me={(mine as ProfileLite | null) ?? null} people={tray} />

        <div className="sticky top-14 z-10 -mx-4 mb-4 flex items-center gap-1 bg-void/70 px-4 py-3 backdrop-blur-xl sm:mx-0 sm:rounded-full sm:px-1.5" role="tablist">
          {(["all", "following"] as const).map((t) => (
            <Link
              key={t}
              href={t === "all" ? "/feed" : "/feed?tab=following"}
              role="tab"
              aria-selected={tab === t}
              className={`press rounded-full px-5 py-2.5 font-display text-sm font-black tracking-[0.1em] uppercase transition-colors ${
                tab === t ? "bg-frost text-void shadow-[0_0_24px_rgb(244_242_255/.25)]" : "text-muted hover:text-frost"
              }`}
            >
              {t === "all" ? "For you" : "Following"}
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
                {mine.status_reason ? ` · Reason: ${mine.status_reason}` : ""}.
              </p>
            </div>
          ) : (
            <PostComposer games={games ?? []} me={(mine as ProfileLite | null) ?? null} autoFocus={compose} />
          )}

          {posts.length === 0 ? (
            <div className="py-20 text-center">
              <p className="type-poster text-6xl">{tab === "following" ? "Queue's quiet." : "No posts yet."}</p>
              <p className="mt-3 text-muted">
                {tab === "following" ? (
                  <>
                    Follow some players to fill this up.{" "}
                    <Link href="/search" className="text-frost underline underline-offset-4">
                      Find players
                    </Link>
                  </>
                ) : (
                  "Be the first to post."
                )}
              </p>
            </div>
          ) : (
            posts.map((p, i) => <PostCard key={p.id} post={p} myId={me} index={i} />)
          )}
        </div>
      </div>

      {me && mine && (
        <RightRail
          me={mine as ProfileLite}
          mine={myScore}
          rank={myRank}
          drop={drop}
          top={topIds.map((id) => ({ p: pmap.get(id)!, s: scores.get(id)! })).filter((x) => x.p)}
          games={hot}
        />
      )}
    </div>
  );
}
