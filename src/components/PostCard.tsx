import Link from "next/link";
import { deletePost } from "@/app/actions";
import { timeAgo, num } from "@/lib/format";
import type { PostView } from "@/lib/types";
import { Avatar } from "./Avatar";
import { LikeButton } from "./LikeButton";
import { VerifiedBadge } from "./VerifiedBadge";

export function PostCard({ post, myId, linkToPost = true }: { post: PostView; myId: string | null; linkToPost?: boolean }) {
  const a = post.author;
  return (
    <article className="panel flex gap-3">
      <Link href={a ? `/u/${a.username}` : "#"} className="shrink-0">
        <Avatar profile={a} />
      </Link>
      <div className="min-w-0 flex-1 space-y-2">
        <header className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <Link href={a ? `/u/${a.username}` : "#"} className="font-bold hover:underline">
            {a?.display_name ?? "Player"}
          </Link>
          {a?.is_verified && <VerifiedBadge />}
          {a && (
            <span className="font-mono text-xs text-muted">
              @{a.username}
            </span>
          )}
          <span className="text-xs text-muted">· {timeAgo(post.created_at)}</span>
          {post.game && <span className="chip cut-sm ms-auto text-xs text-cyan">{post.game.name}</span>}
        </header>
        {post.status !== "visible" && (
          <p className="cap text-cyan">Hidden by moderation · only you can see this</p>
        )}
        <p className="whitespace-pre-wrap break-words leading-relaxed" dir="auto">
          {post.body}
        </p>
        <footer className="flex items-center gap-2 pt-1">
          <LikeButton postId={post.id} liked={post.liked_by_me} count={post.like_count} />
          {linkToPost ? (
            <Link
              href={`/post/${post.id}`}
              className="cut-sm inline-flex min-h-9 items-center gap-2 bg-surface px-3 text-sm text-muted hover:text-frost"
              style={{ boxShadow: "inset 0 0 0 1px var(--color-line)" }}
            >
              Comments <span className="num">{num(post.comment_count)}</span>
            </Link>
          ) : (
            <span className="text-sm text-muted">
              Comments <span className="num">{num(post.comment_count)}</span>
            </span>
          )}
          {myId === post.author_id && (
            <form action={deletePost.bind(null, post.id)} className="ms-auto">
              <button type="submit" className="text-sm text-muted hover:text-frost">
                Delete
              </button>
            </form>
          )}
        </footer>
      </div>
    </article>
  );
}
