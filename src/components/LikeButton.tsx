"use client";

import { useOptimistic, useTransition } from "react";
import { toggleLike } from "@/app/actions";
import { compact } from "@/lib/format";

/** The gg reaction. Quiet when off, Cyan when given. No confetti: a short press and a tick. */
export function LikeButton({
  postId,
  liked,
  count,
  variant = "row",
}: {
  postId: number;
  liked: boolean;
  count: number;
  variant?: "row" | "rail";
}) {
  const [state, setState] = useOptimistic({ liked, count });
  const [, startTransition] = useTransition();
  const toggle = () =>
    startTransition(async () => {
      setState({ liked: !state.liked, count: state.count + (state.liked ? -1 : 1) });
      await toggleLike(postId, !state.liked);
    });

  if (variant === "rail") {
    return (
      <button
        type="button"
        aria-pressed={state.liked}
        aria-label={state.liked ? "Remove your gg" : "Give gg"}
        onClick={toggle}
        className="press flex flex-col items-center gap-1"
      >
        <span
          className={`grid size-12 place-items-center rounded-full font-display text-lg font-black ${
            state.liked ? "bg-cyan text-void" : "bg-void/55 text-frost"
          }`}
          style={state.liked ? undefined : { boxShadow: "inset 0 0 0 1px rgb(244 242 255 / .18)" }}
        >
          gg
        </span>
        <span className="num text-xs text-frost">{compact(state.count)}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      aria-pressed={state.liked}
      aria-label={state.liked ? "Remove your gg" : "Give gg"}
      onClick={toggle}
      className={`press group inline-flex h-9 items-center gap-2 rounded-full pr-3 pl-1 text-sm ${
        state.liked ? "text-cyan" : "text-muted hover:text-frost"
      }`}
    >
      <span
        className={`grid h-7 min-w-9 place-items-center rounded-full px-2 font-display text-[13px] font-black ${
          state.liked ? "bg-cyan text-void" : "bg-raised text-frost group-hover:bg-press"
        }`}
      >
        gg
      </span>
      <span className="num text-[13px]">{compact(state.count)}</span>
    </button>
  );
}
