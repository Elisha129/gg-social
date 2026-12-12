import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ViewTransition } from "react";
import { Avatar } from "@/components/Avatar";
import { GameArt } from "@/components/GameArt";
import { EmptyState } from "@/components/EmptyState";
import { GpPlayer } from "@/components/GpPlayer";
import { GgPost } from "@/components/gg/GgPost";
import { LikeButton } from "@/components/LikeButton";
import { ReportButton } from "@/components/ReportButton";
import { ShareButton } from "@/components/ShareButton";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { filterFeed, hydratePosts } from "@/lib/data";
import { compact } from "@/lib/format";
import { unoptimized } from "@/lib/img";
import { clock } from "@/lib/media";
import { createClient, getUserId } from "@/lib/supabase/server";
import type { FeedPost } from "@/lib/types";

export const metadata: Metadata = { title: "GP's" };

/** GP's: full-height vertical clips, snap scrolling. On desktop a 9:16 stage in the middle. */
export default async function GpsPage({ searchParams }: PageProps<"/gps">) {
  const tab = (await searchParams).tab === "following" ? "following" : "all";
  const me = await getUserId();
  const supabase = await createClient();

  let query = supabase.from("post_feed").select("*").eq("kind", "gp").eq("status", "visible").order("created_at", { ascending: false }).limit(30);
  if (tab === "following" && me) {
    const { data: f } = await supabase.from("follows").select("following_id").eq("follower_id", me);
    query = query.in("author_id", [me, ...(f ?? []).map((r) => r.following_id)]);
  }
  const { data: rows } = await query;
  const gps = await hydratePosts(supabase, await filterFeed(supabase, (rows ?? []) as FeedPost[], me), me);

  return (
    <div className="fixed inset-x-0 top-14 bottom-0 z-0 bg-void">
      <h1 className="sr-only">GP&apos;s</h1>
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex justify-center gap-2 pt-3">
        {(["all", "following"] as const).map((t) => (
          <Link
            key={t}
            href={t === "all" ? "/gps" : "/gps?tab=following"}
            transitionTypes={["tab"]}
            aria-current={tab === t ? "page" : undefined}
            className={`pointer-events-auto rounded-full px-4 py-1.5 font-display text-sm font-black tracking-[0.1em] uppercase backdrop-blur-md ${
              tab === t ? "bg-frost text-void" : "bg-void/40 text-frost/75 hover:text-frost"
            }`}
          >
            {t === "all" ? "For you" : "Scouting"}
          </Link>
        ))}
      </div>

      <ViewTransition key={tab} name="gps-content" enter={{ tab: "tab-swap", default: "none" }} exit={{ tab: "tab-swap", default: "none" }} share={{ tab: "tab-swap", default: "none" }} default="none">
        <div className="h-full">
          {gps.length === 0 ? (
            <div className="grid h-full place-items-center px-6 text-center">
              {tab === "following" ? (
                <EmptyState
                  className="w-full max-w-md"
                  icon="gp"
                  title="No GP's from players you scout."
                  body="Scout players to see their clips here, or watch everything in For you."
                  action={{ href: "/gps", label: "Watch For you" }}
                />
              ) : (
                <EmptyState
                  className="w-full max-w-md"
                  icon="gp"
                  title="No GP's yet."
                  body="Clips up to 60 seconds from the games you play land here. Be the first."
                  action={{ href: "/create?type=gp", label: "Post a GP" }}
                />
              )}
            </div>
          ) : (
            <div data-scroll-memory="gps" data-scroll-root className="no-scrollbar h-full snap-y snap-mandatory overflow-y-auto">
              {gps.map((g, i) => {
                const a = g.author;
                return (
                  <section key={g.id} className="relative flex h-full snap-start snap-always justify-center overflow-hidden" aria-label={`GP by ${a?.display_name ?? "player"}`}>
                    {g.thumbnail_url && (
                      // Blurred backdrop: a tiny file is enough.
                      <Image src={g.thumbnail_url} alt="" aria-hidden fill sizes="64px" unoptimized={unoptimized(g.thumbnail_url)} className="hidden scale-125 object-cover opacity-50 blur-3xl saturate-150 sm:block" />
                    )}
                    <div aria-hidden className="absolute inset-0 hidden bg-[radial-gradient(ellipse_at_center,transparent_30%,#08070f_85%)] sm:block" />
                    <GgPost postId={g.id} liked={g.liked_by_me} count={g.like_count} author={a?.display_name} className="relative h-full w-full overflow-hidden sm:mt-14 sm:mb-[100px] sm:h-[calc(100%-156px)] sm:w-auto sm:aspect-[9/16] sm:rounded-[32px] sm:shadow-[0_40px_120px_-20px_rgb(0_0_0/.9),0_0_0_1px_rgb(244_242_255/.12)]">
                      <GpPlayer first={i === 0} src={g.media_type === "video" ? g.media_url : null} poster={g.thumbnail_url ?? (g.media_type === "image" ? g.media_url : null)} label={g.body} />
                      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-void/70 to-transparent" />
                      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[55%] bg-gradient-to-t from-void via-void/60 to-transparent" />

                      {/* Rail: author circle on top, then one cut-corner glass slab (brand panel shape), hairline-separated. */}
                      <div className="absolute right-3 bottom-28 z-10 flex flex-col items-center gap-3 sm:bottom-8">
                        <Link href={a ? `/u/${a.username}` : "#"} aria-label="Author profile" className="press">
                          <Avatar profile={a} size="md" ring="story" />
                        </Link>
                        <div className="gp-rail flex w-[58px] flex-col items-center px-1 py-1.5">
                          <LikeButton postId={g.id} liked={g.liked_by_me} count={g.like_count} variant="rail" />
                          <span aria-hidden className="h-px w-7 bg-frost/12" />
                          <Link href={`/post/${g.id}`} className="press group flex w-full flex-col items-center gap-1 py-2.5">
                            <svg viewBox="0 0 24 24" className="size-[22px] text-frost group-hover:text-white" aria-hidden>
                              <path d="M4 4h16v11H11l-5 5v-5H4z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="miter" />
                            </svg>
                            <span className="num text-[11px] text-frost/85">{compact(g.comment_count)}</span>
                            <span className="sr-only">replies</span>
                          </Link>
                          <span aria-hidden className="h-px w-7 bg-frost/12" />
                          <ShareButton postId={g.id} title={g.body} variant="rail" />
                          <span aria-hidden className="h-px w-7 bg-frost/12" />
                          <span className="flex w-full flex-col items-center gap-1 py-2.5">
                            <svg viewBox="0 0 24 24" className="size-[22px] text-frost/70" aria-hidden>
                              <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" fill="none" stroke="currentColor" strokeWidth="2" />
                              <circle cx="12" cy="12" r="3" fill="currentColor" />
                            </svg>
                            <span className="num text-[11px] text-frost/70">{compact(g.view_count)}</span>
                            <span className="sr-only">views</span>
                          </span>
                          {me && me !== g.author_id && (
                            <>
                              <span aria-hidden className="h-px w-7 bg-frost/12" />
                              <ReportButton type="gp" id={g.id} variant="rail" />
                            </>
                          )}
                        </div>
                      </div>

                      <div className="absolute right-20 bottom-28 left-4 z-10 space-y-2 [text-shadow:0_1px_3px_rgb(8_7_15/.95)] sm:bottom-8">
                        <Link href={a ? `/u/${a.username}` : "#"} className="flex items-center gap-2">
                          <span className="truncate font-display text-xl font-black tracking-wide uppercase" dir="auto">
                            {a?.display_name ?? "Player"}
                          </span>
                          {a?.is_verified && <VerifiedBadge />}
                        </Link>
                        <p className="line-clamp-2 text-[16px] leading-snug text-frost/95" dir="auto">
                          {g.body}
                        </p>
                        <div className="flex items-center gap-3">
                          {g.game && (
                            <Link href={`/search?game=${g.game.id}`} className="flex items-center gap-2 rounded-full bg-void/50 py-1 pr-3 pl-1 backdrop-blur-md ring-1 ring-frost/15">
                              <GameArt name={g.game.name} label={false} className="size-6 rounded-full" />
                              <span className="font-mono text-[11px] font-bold tracking-wider uppercase">{g.game.name}</span>
                            </Link>
                          )}
                          {g.duration_s && <span className="num text-[11px] text-frost/70">{clock(Number(g.duration_s))}</span>}
                        </div>
                      </div>
                    </GgPost>
                  </section>
                );
              })}
            </div>
          )}
        </div>
      </ViewTransition>
    </div>
  );
}
