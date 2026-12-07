"use client";

import { useOptimistic, useState, useTransition } from "react";
import { toggleLike } from "@/app/actions";
import { compact } from "@/lib/format";

const GIVEN = "linear-gradient(135deg, #ff2e88, #b07bff)";

/** The gg reaction: a pill that lights up Pink→Violet with a short burst when given. */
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
  const [burst, setBurst] = useState(0);
  const [, startTransition] = useTransition();
  const toggle = () => {
    if (!state.liked) setBurst((b) => b + 1);
    startTransition(async () => {
      setState({ liked: !state.liked, count: state.count + (state.liked ? -1 : 1) });
      await toggleLike(postId, !state.liked);
    });
  };

  if (variant === "rail") {
    return (
      <button type="button" aria-pressed={state.liked} aria-label={state.liked ? "Remove your gg" : "Give gg"} onClick={toggle} className="press flex flex-col items-center gap-1.5">
        <span
          key={burst}
          className="grid size-[52px] place-items-center rounded-full font-display text-lg font-black backdrop-blur-md"
          style={{
            background: state.liked ? GIVEN : "rgb(8 7 15 / .45)",
            boxShadow: state.liked ? "0 0 28px rgb(255 46 136 / .55)" : "inset 0 0 0 1px rgb(244 242 255 / .22)",
            animation: burst ? "gg-burst 420ms var(--ease-out)" : undefined,
          }}
        >
          gg
        </span>
        <span className="num text-xs text-frost [text-shadow:0_1px_3px_rgb(8_7_15/.9)]">{compact(state.count)}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      aria-pressed={state.liked}
      aria-label={state.liked ? "Remove your gg" : "Give gg"}
      onClick={toggle}
      className={`press group inline-flex h-9 items-center gap-2 rounded-full pr-3 pl-1 text-sm ${state.liked ? "text-frost" : "text-muted hover:text-frost"}`}
    >
      <span
        key={burst}
        className="grid h-7 min-w-10 place-items-center rounded-full px-2.5 font-display text-[13px] font-black transition-shadow"
        style={{
          background: state.liked ? GIVEN : "rgb(44 37 80 / .7)",
          boxShadow: state.liked ? "0 0 18px rgb(255 46 136 / .5)" : "inset 0 0 0 1px rgb(244 242 255 / .08)",
          animation: burst ? "gg-burst 420ms var(--ease-out)" : undefined,
        }}
      >
        gg
      </span>
      <span className="num text-[13px]">{compact(state.count)}</span>
    </button>
  );
}
