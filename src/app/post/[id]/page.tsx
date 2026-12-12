import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteComment } from "@/app/actions";
import { Avatar } from "@/components/Avatar";
import { PostCard } from "@/components/PostCard";
import { UndoDelete } from "@/components/ux/UndoDelete";
import { ReportButton } from "@/components/ReportButton";
import { hydratePosts, PROFILE_LITE } from "@/lib/data";
import { timeAgo } from "@/lib/format";
import { createClient, getUserId } from "@/lib/supabase/server";
import type { CommentView, FeedPost, ProfileLite } from "@/lib/types";
import { CommentForm } from "./CommentForm";
import { PinButton } from "@/components/ux/PinButton";
import { Mentions } from "@/components/ux/Mentions";

export default async function PostPage({ params }: PageProps<"/post/[id]">) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const me = await getUserId();
  const supabase = await createClient();

  const { data: row } = await supabase.from("post_feed").select("*").eq("id", id).maybeSingle();
  if (!row) notFound();
  const [post] = await hydratePosts(supabase, [row as FeedPost], me);

  const { data: rawComments } = await supabase
    .from("comments")
    .select("id, post_id, author_id, body, created_at")
    .eq("post_id", id)
    .order("created_at");
  const authorIds = [...new Set((rawComments ?? []).map((c) => c.author_id))];
  const { data: authors } = authorIds.length
    ? await supabase.from("profiles").select(PROFILE_LITE).in("id", authorIds)
    : { data: [] };
  const authorMap = new Map((authors as ProfileLite[]).map((a) => [a.id, a]));
  // Pinned reply first (0018; before that migration the column is missing and nothing is pinned).
  const { data: pinRow } = await supabase.from("posts").select("pinned_comment_id").eq("id", id).maybeSingle();
  const pinnedId = (pinRow as { pinned_comment_id?: number | null } | null)?.pinned_comment_id ?? null;
  const comments: CommentView[] = (rawComments ?? [])
    .map((c) => ({ ...c, author: authorMap.get(c.author_id) ?? null }))
    .sort((a, b) => Number(b.id === pinnedId) - Number(a.id === pinnedId));
  const isAuthor = me === post.author_id;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link href="/feed" className="text-sm text-muted hover:text-frost">
        ← Back to feed
      </Link>
      <PostCard post={post} myId={me} linkToPost={false} />
      <section className="space-y-3">
        <h2 className="cap">Replies</h2>
        {comments.map((c) => (
          <div key={c.id} data-comment className={`flex gap-3 border-s-2 ps-4 ${c.id === pinnedId ? "border-cyan" : "border-line"}`}>
            <Link href={c.author ? `/u/${c.author.username}` : "#"}>
              <Avatar profile={c.author} size="sm" />
            </Link>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-2 text-sm">
                <span className="font-bold">{c.author?.display_name ?? "Player"}</span>
                <span className="text-xs text-muted">{timeAgo(c.created_at)}</span>
                {c.id === pinnedId && <span className="font-mono text-[10px] tracking-[0.16em] text-cyan uppercase">Pinned</span>}
                {isAuthor && comments.length > 1 && (
                  <PinButton postId={id} commentId={c.id} pinned={c.id === pinnedId} />
                )}
                {me === c.author_id && (
                  <span className="ms-auto">
                    <UndoDelete action={deleteComment.bind(null, c.id, id)} target="[data-comment]" text="Reply deleted" className="text-xs text-muted hover:text-frost" />
                  </span>
                )}
                {me && me !== c.author_id && (
                  <span className="ms-auto -my-2">
                    <ReportButton type="comment" id={c.id} />
                  </span>
                )}
              </div>
              <p className="whitespace-pre-wrap break-words" dir="auto">
                <Mentions text={c.body} />
              </p>
            </div>
          </div>
        ))}
        {comments.length === 0 && <p className="text-sm text-muted">No replies yet. Start the thread.</p>}
        <CommentForm postId={id} />
      </section>
    </div>
  );
}
