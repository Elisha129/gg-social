import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/Avatar";
import { ComingSoon } from "@/components/ComingSoon";
import { FollowButton } from "@/components/FollowButton";
import { PostCard } from "@/components/PostCard";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { hydratePosts } from "@/lib/data";
import { num } from "@/lib/format";
import { createClient, getUserId } from "@/lib/supabase/server";
import type { FeedPost, Profile } from "@/lib/types";

export async function generateMetadata({ params }: PageProps<"/u/[username]">): Promise<Metadata> {
  return { title: `@${(await params).username}` };
}

export default async function ProfilePage({ params }: PageProps<"/u/[username]">) {
  const { username } = await params;
  const me = await getUserId();
  const supabase = await createClient();

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("username", username.toLowerCase())
    .maybeSingle<Profile>();
  if (!profile) notFound();
  const isMe = me === profile.id;

  const [platforms, favs, followers, following, posts, iFollow, followsMe, plays] = await Promise.all([
    supabase.from("profile_platforms").select("handle, platforms(id, name, sort)").eq("profile_id", profile.id),
    supabase.from("profile_favorite_games").select("position, games(id, name)").eq("profile_id", profile.id).order("position"),
    supabase.from("follows").select("*", { count: "exact", head: true }).eq("following_id", profile.id),
    supabase.from("follows").select("*", { count: "exact", head: true }).eq("follower_id", profile.id),
    supabase.from("post_feed").select("*").eq("kind", "post").eq("author_id", profile.id).order("created_at", { ascending: false }).limit(30),
    me && !isMe
      ? supabase.from("follows").select("follower_id").eq("follower_id", me).eq("following_id", profile.id).maybeSingle()
      : Promise.resolve({ data: null }),
    me && !isMe
      ? supabase.from("follows").select("follower_id").eq("follower_id", profile.id).eq("following_id", me).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from("profile_games").select("games(id, name)").eq("profile_id", profile.id),
  ]);

  type PlatformRow = { handle: string | null; platforms: { id: string; name: string; sort: number } | null };
  type FavRow = { position: number; games: { id: number; name: string } | null };
  const platformList = ((platforms.data ?? []) as unknown as PlatformRow[])
    .filter((p) => p.platforms)
    .sort((a, b) => a.platforms!.sort - b.platforms!.sort);
  const gameList = ((favs.data ?? []) as unknown as FavRow[]).filter((f) => f.games);
  const favIds = new Set(gameList.map((f) => f.games!.id));
  const playList = ((plays.data ?? []) as unknown as { games: { id: number; name: string } | null }[])
    .map((p) => p.games!)
    .filter((g) => g && !favIds.has(g.id));
  const postViews = await hydratePosts(supabase, (posts.data ?? []) as FeedPost[], me);

  const stats = [
    { label: "Followers", value: followers.count ?? 0, key: true },
    { label: "Following", value: following.count ?? 0 },
    { label: "Posts", value: postViews.length },
  ];

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_300px]">
      <div className="space-y-6">
        <section className="panel space-y-5">
          <div className="flex flex-wrap items-start gap-5">
            <Avatar profile={profile} size="lg" />
            <div className="min-w-0 flex-1 space-y-1">
              <h1 className="font-display text-3xl font-black break-words italic" dir="auto">
                {profile.display_name}
                {profile.is_verified && <VerifiedBadge className="ms-2 inline-block size-6 align-middle" />}
              </h1>
              <p className="font-mono text-sm text-muted">@{profile.username}</p>
              {profile.bio && (
                <p className="max-w-prose pt-2 whitespace-pre-wrap" dir="auto">
                  {profile.bio}
                </p>
              )}
            </div>
            <div className="shrink-0">
              {isMe ? (
                <Link href="/settings" className="btn-ghost">
                  Edit profile
                </Link>
              ) : me ? (
                <FollowButton targetId={profile.id} following={Boolean(iFollow.data)} followsMe={Boolean(followsMe.data)} />
              ) : null}
            </div>
          </div>

          <dl className="flex flex-wrap gap-8">
            {stats.map((s) => (
              <div key={s.label}>
                <dt className="cap">{s.label}</dt>
                {/* GG Pink: the one key number on this screen */}
                <dd className={`num text-2xl ${s.key ? "text-pink" : "text-cyan"}`}>{num(s.value)}</dd>
              </div>
            ))}
          </dl>

          {platformList.length > 0 && (
            <div className="space-y-2">
              <h2 className="cap">Platforms</h2>
              <ul className="flex flex-wrap gap-2">
                {platformList.map((p) => (
                  <li key={p.platforms!.id} className="chip cut-sm">
                    <span className="font-bold">{p.platforms!.name}</span>
                    {p.handle && <span className="font-mono text-xs text-muted">{p.handle}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {gameList.length > 0 && (
            <div className="space-y-2">
              <h2 className="cap">Favourite games</h2>
              <ul className="flex flex-wrap gap-2">
                {gameList.map((f) => (
                  <li key={f.games!.id} className="chip cut-sm text-cyan">
                    {f.games!.name}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {playList.length > 0 && (
            <div className="space-y-2">
              <h2 className="cap">Also plays</h2>
              <ul className="flex flex-wrap gap-2">
                {playList.map((g) => (
                  <li key={g.id} className="chip cut-sm text-muted">
                    {g.name}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {isMe && platformList.length === 0 && gameList.length === 0 && (
            <p className="text-sm text-muted">
              Your card is empty. <Link href="/settings" className="text-frost underline">Add platforms and games</Link>.
            </p>
          )}
        </section>

        <section className="space-y-3">
          <h2 className="cap">Posts</h2>
          {postViews.length === 0 ? (
            <p className="text-sm text-muted">No posts yet.</p>
          ) : (
            postViews.map((p) => <PostCard key={p.id} post={p} myId={me} />)
          )}
        </section>
      </div>

      {/* Reserved for the skill-score model (tables: skill_scores, player_games, player_achievements) */}
      <aside className="space-y-4">
        <ComingSoon title="GG score" value="—" text="One rank across all your games, from achievements and their rarity." />
        <ComingSoon title="Player type" text="Skilled or Persistent: does skill or time drive the results?" />
        <ComingSoon title="Steam link" text="Connect Steam to import your games, hours and achievements." />
      </aside>
    </div>
  );
}
