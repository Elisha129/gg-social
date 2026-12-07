import Link from "next/link";
import { deletePost } from "@/app/actions";
import { ago, compact } from "@/lib/format";
import type { PostView } from "@/lib/types";
import { Avatar } from "./Avatar";
import { GameTag } from "./GameTag";
import { LikeButton } from "./LikeButton";
import { VerifiedBadge } from "./VerifiedBadge";

/** Feed row: flat, hairline-separated (no boxed cards), one line of identity, then the post. */
export function PostCard({ post, myId, linkToPost = true }: { post: PostView; myId: string | null; linkToPost?: boolean }) {
  const a = post.author;
  const href = a ? `/u/${a.username}` : "#";
  return (
    <article className="hair flex gap-3 px-4 py-4 transition-colors hover:bg-surface/40 sm:px-5">
      <Link href={href} className="shrink-0" aria-label={a ? `${a.display_name} profile` : "Player"}>
        <Avatar profile={a} />
      </Link>
      <div className="min-w-0 flex-1">
        <header className="flex min-w-0 items-center gap-2">
          <Link href={href} className="truncate font-display text-[15px] font-extrabold hover:underline" dir="auto">
            {a?.display_name ?? "Player"}
          </Link>
          {a?.is_verified && <VerifiedBadge />}
          <span className="truncate font-mono text-xs text-muted">@{a?.username ?? "player"}</span>
          <span className="shrink-0 font-mono text-xs text-muted" title={new Date(post.created_at).toLocaleString("en")}>
            · {ago(post.created_at)}
          </span>
        </header>
        {post.game && <GameTag game={post.game} className="mt-1" />}
        {post.status !== "visible" && (
          <p className="eyebrow mt-2 text-cyan">Hidden by moderation · only you can see this</p>
        )}
        <p className="mt-2 text-[15px] leading-relaxed break-words whitespace-pre-wrap" dir="auto">
          {post.body}
        </p>
        <footer className="mt-3 -ml-1 flex items-center gap-1">
          <LikeButton postId={post.id} liked={post.liked_by_me} count={post.like_count} />
          {linkToPost ? (
            <Link
              href={`/post/${post.id}`}
              className="press inline-flex h-9 items-center gap-2 rounded-full px-3 text-[13px] text-muted hover:bg-raised hover:text-frost"
            >
              <span className="font-display font-extrabold tracking-wide uppercase">Reply</span>
              <span className="num">{compact(post.comment_count)}</span>
            </Link>
          ) : (
            <span className="inline-flex h-9 items-center gap-2 px-3 text-[13px] text-muted">
              <span className="font-display font-extrabold tracking-wide uppercase">Replies</span>
              <span className="num">{compact(post.comment_count)}</span>
            </span>
          )}
          {myId === post.author_id && (
            <form action={deletePost.bind(null, post.id)} className="ms-auto">
              <button type="submit" className="h-9 px-2 font-mono text-[11px] tracking-wider text-muted uppercase hover:text-frost">
                Delete
              </button>
            </form>
          )}
        </footer>
      </div>
    </article>
  );
}
