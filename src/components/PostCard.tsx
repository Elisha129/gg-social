import Image from "next/image";
import Link from "next/link";
import { ViewTransition } from "react";
import { ago, compact } from "@/lib/format";
import { hueOf } from "@/lib/art";
import { unoptimized } from "@/lib/img";
import type { PostView } from "@/lib/types";
import { Avatar } from "./Avatar";
import { GameArt } from "./GameArt";
import { GgPost } from "./gg/GgPost";
import { LikeButton } from "./LikeButton";
import { ReportButton } from "./ReportButton";
import { ShareButton } from "./ShareButton";
import { PostOwnerActions } from "./PostOwnerActions";
import { VerifiedBadge } from "./VerifiedBadge";
import { ClampText } from "./ux/ClampText";
import { LessOfThis } from "./ux/LessOfThis";
import { InlineReplyButton, InlineReplyPanel } from "./ux/InlineReply";

/** Feed card: glass with a pointer spotlight; the tagged game lends its colour and cover art. */
export function PostCard({
  post,
  myId,
  linkToPost = true,
  index = 0,
  avatarTransition = false,
}: {
  post: PostView;
  myId: string | null;
  linkToPost?: boolean;
  index?: number;
  /** Morph this avatar into the profile header on tap. Only one card per author may set it. */
  avatarTransition?: boolean;
}) {
  const a = post.author;
  const href = a ? `/u/${a.username}` : "#";
  const hue = post.game ? hueOf(post.game.name) : 276;
  return (
    <article data-spot data-game-id={post.game?.id} className="glass reveal overflow-hidden rounded-[22px]" style={{ ["--i" as string]: index }}>
      {/* game colour wash along the top edge */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-24 opacity-60" style={{ background: `radial-gradient(60% 100% at 15% 0%, hsl(${hue} 90% 60% / .22), transparent 70%)` }} />
      {/* Double-tap anywhere on the card (not on a control) = gg. */}
      <GgPost postId={post.id} liked={post.liked_by_me} count={post.like_count} author={a?.display_name} className="relative flex gap-3.5 p-4 sm:p-5">
        <Link href={href} className="shrink-0" aria-label={a ? `${a.display_name} profile` : "Player"}>
          {avatarTransition && a ? (
            <ViewTransition name={`avatar-${a.username}`} share="morph" default="none">
              <span className="block rounded-full">
                <Avatar profile={a} />
              </span>
            </ViewTransition>
          ) : (
            <Avatar profile={a} />
          )}
        </Link>
        <div className="min-w-0 flex-1">
          <header className="flex min-w-0 items-center gap-2">
            <Link href={href} className="truncate font-display text-[15px] font-extrabold hover:underline" dir="auto">
              {a?.display_name ?? "Player"}
            </Link>
            {a?.is_verified && <VerifiedBadge />}
            <span className="truncate font-mono text-xs text-muted">@{a?.username ?? "player"}</span>
            <span className="ms-auto shrink-0 font-mono text-xs text-muted" title={new Date(post.created_at).toLocaleString("en")}>
              {ago(post.created_at)}
            </span>
          </header>
          {post.status !== "visible" && <p className="eyebrow mt-2 text-cyan">Hidden by moderation · only you can see this</p>}
          {linkToPost ? (
            <ClampText className="mt-2 text-[15.5px] leading-relaxed break-words whitespace-pre-wrap text-frost/95">{post.body}</ClampText>
          ) : (
            <p className="mt-2 text-[15.5px] leading-relaxed break-words whitespace-pre-wrap text-frost/95" dir="auto">
              {post.body}
            </p>
          )}
          {post.media_type === "image" && post.media_url && (
            // Card column is at most ~560 px wide; 4:3 is reserved until the real ratio is known.
            <Image
              src={post.media_url}
              alt={`Image from ${a?.display_name ?? "a player"}${post.body ? `: ${post.body.slice(0, 120)}` : ""}`}
              width={1200}
              height={900}
              sizes="(min-width: 1024px) 560px, (min-width: 640px) 580px, calc(100vw - 100px)"
              loading={index < 2 ? "eager" : "lazy"}
              unoptimized={unoptimized(post.media_url)}
              className="mt-3 h-auto max-h-[520px] w-full rounded-2xl bg-void/40 object-cover ring-1 ring-frost/10"
            />
          )}

          {post.game && (
            <Link
              href={`/search?game=${post.game.id}`}
              className="group/game mt-3 flex items-center gap-3 rounded-2xl bg-void/40 p-1.5 pr-4 transition-colors hover:bg-void/70"
              style={{ boxShadow: `inset 0 0 0 1px hsl(${hue} 80% 70% / .18)` }}
            >
              <GameArt name={post.game.name} className="size-11 shrink-0 rounded-xl" />
              <span className="min-w-0 flex-1">
                <span className="block font-mono text-[10px] tracking-[0.18em] text-muted uppercase">Playing</span>
                <span className="block truncate font-display text-sm font-extrabold tracking-wide uppercase">{post.game.name}</span>
              </span>
              <span className="font-mono text-xs text-muted transition-transform group-hover/game:translate-x-0.5">→</span>
            </Link>
          )}

          <footer className="mt-3 -ml-1 flex flex-wrap items-center gap-x-1">
            <LikeButton postId={post.id} liked={post.liked_by_me} count={post.like_count} />
            {linkToPost && myId ? (
              <InlineReplyButton postId={post.id} count={post.comment_count} />
            ) : linkToPost ? (
              <Link href={`/post/${post.id}`} className="press inline-flex h-9 items-center gap-2 rounded-full px-3 text-[13px] text-muted hover:bg-raised hover:text-frost">
                <span className="font-display font-extrabold tracking-wide uppercase">Reply</span>
                <span className="num">{compact(post.comment_count)}</span>
              </Link>
            ) : (
              <span className="inline-flex h-9 items-center gap-2 px-3 text-[13px] text-muted">
                <span className="font-display font-extrabold tracking-wide uppercase">Replies</span>
                <span className="num">{compact(post.comment_count)}</span>
              </span>
            )}
            <ShareButton postId={post.id} title={post.body} />
            {myId === post.author_id && (
              <PostOwnerActions postId={post.id} body={post.body} editable={post.kind === "post"} />
            )}
            {myId && myId !== post.author_id && (
              <span className="ms-auto flex items-center">
                {linkToPost && <LessOfThis postId={post.id} game={post.game} />}
                <ReportButton type={post.kind} id={post.id} />
              </span>
            )}
          </footer>
          {linkToPost && myId && <InlineReplyPanel postId={post.id} count={post.comment_count} />}
        </div>
      </GgPost>
    </article>
  );
}
