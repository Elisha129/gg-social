import type { Metadata } from "next";
import Link from "next/link";
import { ComingSoon } from "@/components/ComingSoon";
import { PostCard } from "@/components/PostCard";
import { PostComposer } from "@/components/PostComposer";
import { hydratePosts } from "@/lib/data";
import { createClient, getUserId } from "@/lib/supabase/server";
import type { FeedPost } from "@/lib/types";

export const metadata: Metadata = { title: "Feed" };

export default async function FeedPage({ searchParams }: PageProps<"/feed">) {
  const tab = (await searchParams).tab === "following" ? "following" : "all";
  const me = await getUserId();
  const supabase = await createClient();

  let query = supabase.from("post_feed").select("*").eq("kind", "post").order("created_at", { ascending: false }).limit(50);
  if (tab === "following" && me) {
    const { data: f } = await supabase.from("follows").select("following_id").eq("follower_id", me);
    query = query.in("author_id", [me, ...(f ?? []).map((r) => r.following_id)]);
  }

  const [{ data: rows }, { data: games }, { data: mine }] = await Promise.all([
    query,
    supabase.from("games").select("id, name").order("name"),
    supabase.from("profiles").select("status, status_reason").eq("id", me ?? "").maybeSingle(),
  ]);
  const blocked = mine && mine.status !== "active";
  const posts = await hydratePosts(supabase, (rows ?? []) as FeedPost[], me);

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_280px]">
      <div className="space-y-4">
        {blocked ? (
          <div className="panel space-y-1" role="status">
            <p className="cap text-cyan">{mine.status === "banned" ? "Account banned" : "Account suspended"}</p>
            <p>
              You can browse, but you cannot post, comment, give gg or follow
              {mine.status_reason ? ` · Reason: ${mine.status_reason}` : ""}.
            </p>
          </div>
        ) : (
          <PostComposer games={games ?? []} />
        )}
        <div className="flex gap-1 border-b border-line" role="tablist">
          {(["all", "following"] as const).map((t) => (
            <Link
              key={t}
              href={t === "all" ? "/feed" : "/feed?tab=following"}
              role="tab"
              aria-selected={tab === t}
              className={`px-3 py-2.5 text-sm font-medium ${
                tab === t ? "text-frost shadow-[inset_0_-2px_var(--color-cyan)]" : "text-muted hover:text-frost"
              }`}
            >
              {t === "all" ? "Everyone" : "Following"}
            </Link>
          ))}
        </div>
        {posts.length === 0 ? (
          <div className="panel text-muted">
            {tab === "following" ? (
              <>
                Nothing here yet. <Link href="/search" className="text-frost underline">Find players to follow</Link>.
              </>
            ) : (
              "No posts yet. Be the first to post."
            )}
          </div>
        ) : (
          posts.map((p) => <PostCard key={p.id} post={p} myId={me} />)
        )}
      </div>

      <aside className="space-y-4">
        <ComingSoon title="Your next game" text="A pick based on how you play, not just what you own." />
        <ComingSoon title="Ask an expert" text="Get tips from players with a proven record in that game." />
        <ComingSoon title="Leaderboard" text="Top players by skill score, per game and overall." />
      </aside>
    </div>
  );
}
