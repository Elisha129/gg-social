"use client";

import { useOptimistic, useState, useTransition } from "react";
import { toggleFollow } from "@/app/actions";
import { popClass, tap } from "@/lib/haptics";
import { toast } from "@/lib/toast";

/** Follow: optimistic, with a short pop and a drawn check when you start following. */
export function FollowButton({ targetId, following, followsMe, size = "md" }: { targetId: string; following: boolean; followsMe: boolean; size?: "md" | "sm" }) {
  const [on, setOn] = useOptimistic(following);
  const [pops, setPops] = useState(0);
  const [pending, startTransition] = useTransition();
  const label = on ? "Scouting" : followsMe ? "Scout back" : "Scout";

  return (
    <button
      type="button"
      aria-pressed={on}
      aria-busy={pending}
      className={`press inline-flex ${size === "sm" ? "h-9 px-4 text-[11px]" : "h-11 px-7 text-sm"} shrink-0 items-center justify-center gap-2 rounded-full font-display font-black tracking-[0.1em] uppercase transition-colors ${
        on ? "bg-frost/10 text-frost ring-1 ring-frost/20 hover:bg-frost/15" : "text-white shadow-[0_0_28px_rgb(255_46_136/.5)] [background:linear-gradient(135deg,#ff2e88,#b07bff)]"
      } ${popClass(pops)}`}
      onClick={() => {
        if (pending) return;
        if (!on) {
          setPops((n) => n + 1);
          tap();
        }
        const next = !on;
        startTransition(async () => {
          setOn(next);
          await toggleFollow(targetId, next);
        });
        // Unscouting is one tap with Undo, not a confirm step.
        if (!next)
          toast({
            text: "Stopped scouting",
            action: { label: "Undo", run: () => startTransition(async () => { setOn(true); await toggleFollow(targetId, true); }) },
          });
      }}
    >
      {on && pops > 0 && (
        <svg viewBox="0 0 24 24" className="check-draw size-4" aria-hidden>
          <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
      {label}
    </button>
  );
}
