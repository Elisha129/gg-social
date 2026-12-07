import type { Metadata } from "next";
import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { GameTag } from "@/components/GameTag";
import { GpPlayer } from "@/components/GpPlayer";
import { LikeButton } from "@/components/LikeButton";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { hydratePosts } from "@/lib/data";
import { compact } from "@/lib/format";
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
  const gps = await hydratePosts(supabase, (rows ?? []) as FeedPost[], me);

  return (
    <div className="fixed inset-x-0 top-14 bottom-0 z-0 bg-void">
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex justify-center gap-6 pt-3">
        {(["all", "following"] as const).map((t) => (
          <Link
            key={t}
            href={t === "all" ? "/gps" : "/gps?tab=following"}
            aria-current={tab === t ? "page" : undefined}
            className={`pointer-events-auto font-display text-sm font-black tracking-[0.1em] uppercase drop-shadow-[0_1px_2px_rgb(8_7_15/.9)] ${
              tab === t ? "text-frost underline decoration-cyan decoration-2 underline-offset-8" : "text-frost/60 hover:text-frost"
            }`}
          >
            {t === "all" ? "For you" : "Following"}
          </Link>
        ))}
      </div>

      {gps.length === 0 ? (
        <div className="grid h-full place-items-center px-6 text-center">
          <div>
            <p className="type-title text-5xl">No GP&apos;s yet.</p>
            <p className="mt-2 text-muted">Clips from the games you play land here.</p>
          </div>
        </div>
      ) : (
        <div className="no-scrollbar h-full snap-y snap-mandatory overflow-y-auto">
          {gps.map((g) => {
            const a = g.author;
            return (
              <section key={g.id} className="relative flex h-full snap-start snap-always justify-center" aria-label={`GP by ${a?.display_name ?? "player"}`}>
                <div className="relative h-full w-full overflow-hidden sm:mt-14 sm:mb-[100px] sm:h-[calc(100%-156px)] sm:w-auto sm:aspect-[9/16] sm:rounded-[28px]" style={{ boxShadow: "inset 0 0 0 1px var(--color-line)" }}>
                  <GpPlayer src={g.media_type === "video" ? g.media_url : null} poster={g.thumbnail_url ?? (g.media_type === "image" ? g.media_url : null)} label={g.body} />

                  <div className="absolute right-3 bottom-28 z-10 flex flex-col items-center gap-5 sm:bottom-8">
                    <Link href={a ? `/u/${a.username}` : "#"} aria-label="Author profile" className="press">
                      <Avatar profile={a} size="md" ring="story" />
                    </Link>
                    <LikeButton postId={g.id} liked={g.liked_by_me} count={g.like_count} variant="rail" />
                    <Link href={`/post/${g.id}`} className="press flex flex-col items-center gap-1">
                      <span className="grid size-12 place-items-center rounded-full bg-void/55" style={{ boxShadow: "inset 0 0 0 1px rgb(244 242 255 / .18)" }}>
                        <svg viewBox="0 0 24 24" className="size-5 text-frost" aria-hidden>
                          <path d="M4 4h16v11H11l-5 5v-5H4z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="miter" />
                        </svg>
                      </span>
                      <span className="num text-xs text-frost">{compact(g.comment_count)}</span>
                      <span className="sr-only">replies</span>
                    </Link>
                    <span className="flex flex-col items-center gap-1">
                      <span className="grid size-12 place-items-center rounded-full bg-void/55" style={{ boxShadow: "inset 0 0 0 1px rgb(244 242 255 / .18)" }}>
                        <svg viewBox="0 0 24 24" className="size-5 text-frost" aria-hidden>
                          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" fill="none" stroke="currentColor" strokeWidth="2" />
                          <circle cx="12" cy="12" r="3" fill="currentColor" />
                        </svg>
                      </span>
                      <span className="num text-xs text-frost">{compact(g.view_count)}</span>
                      <span className="sr-only">views</span>
                    </span>
                  </div>

                  <div className="absolute right-20 bottom-28 left-4 z-10 space-y-2 [text-shadow:0_1px_3px_rgb(8_7_15/.95)] sm:bottom-8">
                    <Link href={a ? `/u/${a.username}` : "#"} className="flex items-center gap-2">
                      <span className="truncate font-display text-base font-black tracking-wide uppercase" dir="auto">
                        {a?.display_name ?? "Player"}
                      </span>
                      {a?.is_verified && <VerifiedBadge />}
                    </Link>
                    <p className="line-clamp-2 text-[15px] leading-snug" dir="auto">
                      {g.body}
                    </p>
                    <div className="flex items-center gap-3">
                      {g.game && <GameTag game={g.game} />}
                      {g.duration_s && <span className="num text-[11px] text-frost/70">0:{String(g.duration_s).padStart(2, "0")}</span>}
                    </div>
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
