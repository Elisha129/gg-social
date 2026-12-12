"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CommentForm } from "@/app/post/[id]/CommentForm";
import { compact } from "@/lib/format";

const EVENT = "gg:inline-reply";

/**
 * "Inline reply": Reply on a feed card opens the reply box right under the card instead of
 * leaving the feed. Cmd/Ctrl-click (or long press) still opens the full thread.
 */
export function InlineReplyButton({ postId, count }: { postId: number; count: number }) {
  return (
    <Link
      href={`/post/${postId}`}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        window.dispatchEvent(new CustomEvent(EVENT, { detail: postId }));
      }}
      className="press inline-flex h-9 items-center gap-2 rounded-full px-3 text-[13px] text-muted hover:bg-raised hover:text-frost"
    >
      <span className="font-display font-extrabold tracking-wide uppercase">Reply</span>
      <span className="num">{compact(count)}</span>
    </Link>
  );
}

export function InlineReplyPanel({ postId, count }: { postId: number; count: number }) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(0);
  useEffect(() => {
    const on = (e: Event) => {
      if ((e as CustomEvent<number>).detail === postId) setOpen((o) => !o);
    };
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, [postId]);
  if (!open) return null;
  return (
    <div data-no-gg className="rise mt-3 border-t border-frost/10 pt-1">
      <CommentForm postId={postId} autoFocus onSent={() => setSent((n) => n + 1)} />
      <p className="mt-2 flex items-center gap-3 text-xs text-muted">
        {sent > 0 ? <span className="text-cyan">Reply sent.</span> : null}
        <Link href={`/post/${postId}`} className="hover:text-frost">
          {count + sent > 0 ? `View all ${compact(count + sent)} replies →` : "Open thread →"}
        </Link>
      </p>
    </div>
  );
}
