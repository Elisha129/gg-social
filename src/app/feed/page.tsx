import type { Metadata } from "next";
import Link from "next/link";
import { PostCard } from "@/components/PostCard";
import { PostComposer } from "@/components/PostComposer";
import { RightRail } from "@/components/RightRail";
import { StoriesRow } from "@/components/StoriesRow";
import { hydratePosts, PROFILE_LITE } from "@/lib/data";
import { createClient, getUserId } from "@/lib/supabase/server";
import type { FeedPost, ProfileLite } from "@/lib/types";

export const metadata: Metadata = { title: "Feed" };

export default async function FeedPage({ searchParams }: PageProps<"/feed">) {
  const sp = await searchParams;
  const tab = sp.tab === "following" ? "following" : "all";
  const compose = sp.compose === "1";
  const me = await getUserId();
  const supabase = await createClient();

  const { data: f } = me ? await supabase.from("follows").select("following_id").eq("follower_id", me) : { data: [] };
  const followingIds = (f ?? []).map((r) => r.following_id as string);

  let query = supabase.from("post_feed").select("*").eq("kind", "post").order("created_at", { ascending: false }).limit(50);
  if (tab === "following" && me) query = query.in("author_id", [me, ...followingIds]);

  const [{ data: rows }, { data: games }, { data: mine }, { data: stories }] = await Promise.all([
    query,
    supabase.from("games").select("id, name").order("name"),
    supabase.from("profiles").select(`${PROFILE_LITE}, status, status_reason`).eq("id", me ?? "").maybeSingle(),
    supabase.from("post_feed").select("id, author_id").eq("kind", "story").gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false }).limit(60),
  ]);
  const blocked = mine && mine.status !== "active";
  const posts = await hydratePosts(supabase, (rows ?? []) as FeedPost[], me);

  // Stories tray: people with a live story; seen = I viewed all of theirs.
  const storyAuthors = [...new Set((stories ?? []).map((s) => s.author_id as string))].filter((id) => id !== me);
  const [{ data: storyPeople }, { data: views }] = await Promise.all([
    storyAuthors.length ? supabase.from("profiles").select(PROFILE_LITE).in("id", storyAuthors) : Promise.resolve({ data: [] }),
    me && stories?.length
      ? supabase.from("post_views").select("post_id").eq("profile_id", me).in("post_id", stories.map((s) => s.id))
      : Promise.resolve({ data: [] as { post_id: number }[] }),
  ]);
  const seenIds = new Set((views ?? []).map((v) => v.post_id));
  const tray = ((storyPeople ?? []) as ProfileLite[])
    .map((p) => ({ profile: p, seen: (stories ?? []).filter((s) => s.author_id === p.id).every((s) => seenIds.has(s.id)) }))
    .sort((a, b) => Number(a.seen) - Number(b.seen));

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,640px)_320px] lg:justify-center">
      <div className="min-w-0">
        <StoriesRow me={(mine as ProfileLite | null) ?? null} people={tray} />

        <div className="sticky top-14 z-10 -mx-4 flex gap-8 border-b border-line bg-void/85 px-4 backdrop-blur-md sm:mx-0 sm:px-5" role="tablist">
          {(["all", "following"] as const).map((t) => (
            <Link
              key={t}
              href={t === "all" ? "/feed" : "/feed?tab=following"}
              role="tab"
              aria-selected={tab === t}
              className="tab"
            >
              {t === "all" ? "For you" : "Following"}
            </Link>
          ))}
        </div>

        <div className="-mx-4 sm:mx-0">
          {blocked ? (
            <div className="hair space-y-1 px-4 py-4 sm:px-5" role="status">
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
            <div className="px-4 py-16 text-center sm:px-5">
              <p className="type-title text-4xl">{tab === "following" ? "Queue's quiet." : "No posts yet."}</p>
              <p className="mt-2 text-muted">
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
            posts.map((p) => <PostCard key={p.id} post={p} myId={me} />)
          )}
        </div>
      </div>

      {me && <RightRail supabase={supabase} me={me} />}
    </div>
  );
}
