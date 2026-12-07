import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/Avatar";
import { BottleCap, monogram } from "@/components/BottleCap";
import { FollowButton } from "@/components/FollowButton";
import { PostCard } from "@/components/PostCard";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { getDropProgress, getScores, hydratePosts } from "@/lib/data";
import { compact, num } from "@/lib/format";
import { createClient, getUserId } from "@/lib/supabase/server";
import type { FeedPost, Profile } from "@/lib/types";

export async function generateMetadata({ params }: PageProps<"/u/[username]">): Promise<Metadata> {
  return { title: `@${(await params).username}` };
}

export default async function ProfilePage({ params, searchParams }: PageProps<"/u/[username]">) {
  const { username } = await params;
  const tab = (await searchParams).tab === "gps" ? "gps" : "posts";
  const me = await getUserId();
  const supabase = await createClient();

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("username", username.toLowerCase())
    .maybeSingle<Profile>();
  if (!profile) notFound();
  const isMe = me === profile.id;

  const [platforms, favs, followers, following, posts, iFollow, followsMe, plays, scores, drop] = await Promise.all([
    supabase.from("profile_platforms").select("handle, platforms(id, name, sort)").eq("profile_id", profile.id),
    supabase.from("profile_favorite_games").select("position, games(id, name)").eq("profile_id", profile.id).order("position"),
    supabase.from("follows").select("*", { count: "exact", head: true }).eq("following_id", profile.id),
    supabase.from("follows").select("*", { count: "exact", head: true }).eq("follower_id", profile.id),
    supabase.from("post_feed").select("*").eq("kind", tab === "gps" ? "gp" : "post").eq("author_id", profile.id).order("created_at", { ascending: false }).limit(30),
    me && !isMe
      ? supabase.from("follows").select("follower_id").eq("follower_id", me).eq("following_id", profile.id).maybeSingle()
      : Promise.resolve({ data: null }),
    me && !isMe
      ? supabase.from("follows").select("follower_id").eq("follower_id", profile.id).eq("following_id", me).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from("profile_games").select("games(id, name)").eq("profile_id", profile.id),
    getScores(supabase, [profile.id]),
    getDropProgress(supabase, profile.id),
  ]);

  type PlatformRow = { handle: string | null; platforms: { id: string; name: string; sort: number } | null };
  type FavRow = { position: number; games: { id: number; name: string } | null };
  const platformList = ((platforms.data ?? []) as unknown as PlatformRow[])
    .filter((p) => p.platforms)
    .sort((a, b) => a.platforms!.sort - b.platforms!.sort);
  const favList = ((favs.data ?? []) as unknown as FavRow[]).filter((f) => f.games).map((f) => f.games!);
  const favIds = new Set(favList.map((g) => g.id));
  const playList = ((plays.data ?? []) as unknown as { games: { id: number; name: string } | null }[])
    .map((p) => p.games!)
    .filter((g) => g && !favIds.has(g.id));
  const postViews = await hydratePosts(supabase, (posts.data ?? []) as FeedPost[], me);
  const score = scores.get(profile.id);
  const typeLabel = score?.player_type === "skilled" ? "Skilled" : score?.player_type === "persistent" ? "Persistent" : null;

  return (
    <div className="mx-auto max-w-3xl">
      {/* Identity */}
      <section className="flex items-center gap-4 sm:gap-6">
        <Avatar profile={profile} size="xl" ring="seen" />
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-2">
            <h1 className="type-title truncate text-4xl sm:text-5xl" dir="auto">
              {profile.display_name}
            </h1>
            {profile.is_verified && <VerifiedBadge />}
          </div>
          <p className="mt-1 font-mono text-sm text-muted">@{profile.username}</p>
        </div>
        <div className="hidden shrink-0 sm:block">
          {isMe ? (
            <Link href="/settings" className="btn-ghost btn-sm">
              Edit profile
            </Link>
          ) : me ? (
            <FollowButton targetId={profile.id} following={Boolean(iFollow.data)} followsMe={Boolean(followsMe.data)} />
          ) : null}
        </div>
      </section>

      {profile.bio && (
        <p className="mt-5 max-w-prose text-[15px] leading-relaxed whitespace-pre-wrap" dir="auto">
          {profile.bio}
        </p>
      )}

      <div className="mt-5 sm:hidden">
        {isMe ? (
          <Link href="/settings" className="btn-ghost btn-sm w-full">
            Edit profile
          </Link>
        ) : me ? (
          <FollowButton targetId={profile.id} following={Boolean(iFollow.data)} followsMe={Boolean(followsMe.data)} />
        ) : null}
      </div>

      {/* Score + stats */}
      <section className="mt-8 grid grid-cols-3 border-y border-line sm:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="col-span-3 border-b border-line py-5 sm:col-span-1 sm:border-r sm:border-b-0 sm:pr-6">
          <p className="eyebrow">GG score</p>
          <div className="mt-1 flex items-end gap-3">
            {/* GG Pink: the one key number on this screen */}
            <span className={`num text-7xl leading-none tracking-tighter ${score ? "text-pink" : "text-muted"}`}>
              {score ? Math.round(score.score) : "—"}
            </span>
            <span className="mb-1.5 space-y-1">
              {score?.percentile != null && (
                <span className="block font-mono text-xs font-bold tracking-wider text-cyan">TOP {num(100 - score.percentile)}%</span>
              )}
              {typeLabel && (
                <span className="inline-block px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-[0.14em] text-cyan uppercase" style={{ boxShadow: "inset 0 0 0 1px var(--color-cyan)" }}>
                  {typeLabel}
                </span>
              )}
            </span>
          </div>
          {!score && <p className="mt-2 text-xs text-muted">Not ranked yet. Link Steam to get a score.</p>}
        </div>
        {[
          { label: "gg received", value: drop.total },
          { label: "Followers", value: followers.count ?? 0 },
          { label: "Following", value: following.count ?? 0 },
        ].map((s, i) => (
          <div key={s.label} className={`py-5 ${i ? "border-l border-line pl-4 sm:pl-6" : "sm:pl-6"}`}>
            <p className="eyebrow">{s.label}</p>
            <p className="num mt-2 text-3xl leading-none">{compact(s.value)}</p>
          </div>
        ))}
      </section>

      {isMe && (
        <section className="mt-4 flex items-center gap-4">
          <span className="eyebrow shrink-0">Next drop</span>
          <div className="h-[3px] flex-1 bg-line" aria-hidden>
            <div className="h-full bg-cyan" style={{ width: `${(drop.into / drop.per) * 100}%` }} />
          </div>
          <span className="num shrink-0 text-xs">
            {drop.into}
            <span className="text-muted"> / {drop.per}</span>
          </span>
        </section>
      )}

      {/* Rotation shelf */}
      <section className="mt-10">
        <div className="flex items-baseline justify-between">
          <h2 className="type-title text-3xl">Rotation</h2>
          {isMe && (
            <Link href="/settings" className="eyebrow hover:text-frost">
              Edit
            </Link>
          )}
        </div>
        {typeLabel || platformList.length || favList.length || playList.length ? (
          <ul className="no-scrollbar -mx-4 mt-4 flex gap-3 overflow-x-auto px-4 pb-4 sm:mx-0 sm:flex-wrap sm:px-0">
            {typeLabel && <BottleCap tone="type" mark={typeLabel === "Skilled" ? "SK" : "PS"} label={typeLabel} sub="player type" />}
            {platformList.map((p) => (
              <BottleCap key={p.platforms!.id} tone="platform" mark={monogram(p.platforms!.name)} label={p.platforms!.name} sub={p.handle ?? undefined} />
            ))}
            {favList.map((g) => (
              <BottleCap key={g.id} mark={monogram(g.name)} label={g.name} sub="main" />
            ))}
            {playList.map((g) => (
              <BottleCap key={g.id} mark={monogram(g.name)} label={g.name} />
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-muted">
            {isMe ? (
              <>
                Empty shelf.{" "}
                <Link href="/settings" className="text-frost underline underline-offset-4">
                  Add your games and platforms
                </Link>
              </>
            ) : (
              "Nothing on the shelf yet."
            )}
          </p>
        )}
      </section>

      {/* Content */}
      <section className="mt-6">
        <div className="flex gap-8 border-b border-line" role="tablist">
          {(["posts", "gps"] as const).map((t) => (
            <Link key={t} href={t === "posts" ? `/u/${profile.username}` : `/u/${profile.username}?tab=gps`} role="tab" aria-selected={tab === t} className="tab">
              {t === "posts" ? "Posts" : "GP's"}
            </Link>
          ))}
        </div>
        {postViews.length === 0 ? (
          <p className="py-12 text-center text-muted">{tab === "gps" ? "No GP's yet." : "No posts yet."}</p>
        ) : tab === "gps" ? (
          <ul className="mt-1 grid grid-cols-3 gap-1">
            {postViews.map((g) => (
              <li key={g.id}>
                <Link href={`/post/${g.id}`} className="relative block aspect-[9/16] overflow-hidden bg-surface">
                  {(g.thumbnail_url || g.media_type === "image") && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={(g.thumbnail_url ?? g.media_url)!} alt="" className="size-full object-cover" />
                  )}
                  <span className="num absolute bottom-2 left-2 text-xs [text-shadow:0_1px_3px_rgb(8_7_15/.95)]">▶ {compact(g.view_count)}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="-mx-4 sm:mx-0">
            {postViews.map((p) => (
              <PostCard key={p.id} post={p} myId={me} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
