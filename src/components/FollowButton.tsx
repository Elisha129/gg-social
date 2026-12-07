"use client";

import { useOptimistic, useTransition } from "react";
import { toggleFollow } from "@/app/actions";

export function FollowButton({ targetId, following, followsMe }: { targetId: string; following: boolean; followsMe: boolean }) {
  const [on, setOn] = useOptimistic(following);
  const [pending, startTransition] = useTransition();
  const label = on ? (followsMe ? "Friends" : "Following") : followsMe ? "Follow back" : "Follow";

  return (
    <button
      type="button"
      disabled={pending}
      aria-pressed={on}
      className={`press inline-flex h-11 items-center rounded-full px-7 font-display text-sm font-black tracking-[0.1em] uppercase ${
        on ? "bg-frost/10 text-frost ring-1 ring-frost/20 hover:bg-frost/15" : "text-white shadow-[0_0_28px_rgb(255_46_136/.5)] [background:linear-gradient(135deg,#ff2e88,#b07bff)]"
      }`}
      onClick={() =>
        startTransition(async () => {
          setOn(!on);
          await toggleFollow(targetId, !on);
        })
      }
    >
      {label}
    </button>
  );
}
