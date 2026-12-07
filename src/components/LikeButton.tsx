"use client";

import { useOptimistic, useTransition } from "react";
import { toggleLike } from "@/app/actions";
import { num } from "@/lib/format";

export function LikeButton({ postId, liked, count }: { postId: number; liked: boolean; count: number }) {
  const [state, setState] = useOptimistic({ liked, count });
  const [, startTransition] = useTransition();

  return (
    <button
      type="button"
      aria-pressed={state.liked}
      aria-label={state.liked ? "Remove your gg" : "Give gg"}
      onClick={() =>
        startTransition(async () => {
          setState({ liked: !state.liked, count: state.count + (state.liked ? -1 : 1) });
          await toggleLike(postId, !state.liked);
        })
      }
      className={`cut-sm inline-flex min-h-9 items-center gap-2 px-3 text-sm transition-colors ${
        state.liked ? "bg-cyan/10 text-cyan" : "bg-surface text-muted hover:text-frost"
      }`}
      style={{ boxShadow: `inset 0 0 0 1px ${state.liked ? "rgb(25 230 255 / .4)" : "var(--color-line)"}` }}
    >
      <span className="font-display font-extrabold">gg</span>
      <span className="num">{num(state.count)}</span>
    </button>
  );
}
