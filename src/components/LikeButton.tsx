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
    // Sits inside the GP rail slab: bare type, no circle. Given = Pink "gg" with a lit underline.
    return (
      <button type="button" aria-pressed={liked} aria-label={label} onClick={toggle} className="press group flex w-full flex-col items-center gap-1 py-2">
        <span
          ref={counter}
          key={bumps}
          className={`relative font-display text-[22px] leading-none font-black transition-colors ${liked ? "text-pink" : "text-frost group-hover:text-white"}`}
          style={{ animation: pop }}
        >
          gg
          <span aria-hidden className={`absolute inset-x-0 -bottom-1.5 mx-auto h-[2px] origin-center bg-pink transition-transform duration-300 ${liked ? "scale-x-100" : "scale-x-0"}`} />
        </span>
        <span className="num mt-1 text-[11px] text-frost/85">{num}</span>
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
