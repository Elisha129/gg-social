"use client";

import { compact } from "@/lib/format";
import { GgPost, useGg } from "./gg/GgPost";

const GIVEN = "linear-gradient(135deg, #ff2e88, #b07bff)";

type Props = { postId: number; liked: boolean; count: number; variant?: "row" | "rail" };

/**
 * The gg reaction: a pill that lights up Pink→Violet when given. Inside a <GgPost> it shares
 * that post's state (so a double-tap on the card lands here); on its own it makes its own.
 */
export function LikeButton(props: Props) {
  const gg = useGg();
  if (gg) return <Pill variant={props.variant ?? "row"} />;
  return (
    <GgPost postId={props.postId} liked={props.liked} count={props.count} zone={false}>
      <Pill variant={props.variant ?? "row"} />
    </GgPost>
  );
}

function Pill({ variant }: { variant: "row" | "rail" }) {
  const { liked, count, bumps, toggle, counter } = useGg()!;
  const label = liked ? "Remove your gg" : "Give gg";
  const pop = bumps ? "gg-burst 420ms var(--ease-out)" : undefined;
  const num = (
    <span className="relative inline-block overflow-hidden">
      <span key={bumps} className={bumps ? "gg-roll inline-block" : "inline-block"}>
        {compact(count)}
      </span>
    </span>
  );

  if (variant === "rail") {
    return (
      <button type="button" aria-pressed={liked} aria-label={label} onClick={toggle} className="press flex flex-col items-center gap-1.5">
        <span
          ref={counter}
          key={bumps}
          className="grid size-[52px] place-items-center rounded-full font-display text-lg font-black backdrop-blur-md"
          style={{
            background: liked ? GIVEN : "rgb(8 7 15 / .45)",
            boxShadow: liked ? "0 0 28px rgb(255 46 136 / .55)" : "inset 0 0 0 1px rgb(244 242 255 / .22)",
            animation: pop,
          }}
        >
          gg
        </span>
        <span className="num text-xs text-frost [text-shadow:0_1px_3px_rgb(8_7_15/.9)]">{num}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      aria-pressed={liked}
      aria-label={label}
      onClick={toggle}
      className={`press group inline-flex h-9 items-center gap-2 rounded-full pr-3 pl-1 text-sm ${liked ? "text-frost" : "text-muted hover:text-frost"}`}
    >
      <span
        ref={counter}
        key={bumps}
        className="grid h-7 min-w-10 place-items-center rounded-full px-2.5 font-display text-[13px] font-black transition-shadow"
        style={{
          background: liked ? GIVEN : "rgb(44 37 80 / .7)",
          boxShadow: liked ? "0 0 18px rgb(255 46 136 / .5)" : "inset 0 0 0 1px rgb(244 242 255 / .08)",
          animation: pop,
        }}
      >
        gg
      </span>
      <span className="num text-[13px]">{num}</span>
    </button>
  );
}
