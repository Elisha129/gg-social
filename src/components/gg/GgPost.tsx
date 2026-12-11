"use client";

import { createContext, useCallback, useContext, useOptimistic, useRef, useState, useTransition, type ReactNode, type RefObject } from "react";
import { toggleLike } from "@/app/actions";
import { tap } from "@/lib/haptics";
import { ggBurst, ggToast } from "./burst";

type Gg = {
  liked: boolean;
  count: number;
  /** Bumps on every landed gg: keys the pill pop and the number roll. */
  bumps: number;
  toggle: () => void;
  counter: RefObject<HTMLSpanElement | null>;
};

const GgContext = createContext<Gg | null>(null);
export const useGg = () => useContext(GgContext);

/** Taps on these never count toward a double-tap. */
const INTERACTIVE = "a,button,input,textarea,select,label,summary,[role=button],[data-no-gg]";
const WINDOW_MS = 300;
const SLOP_PX = 30;

/**
 * Owns one post's gg state and turns its surface into a double-tap zone:
 * double-tap (or double-click) anywhere that isn't a control gives gg, plays the GG Burst
 * at the finger, flies the logo into the gg counter and rolls it +1.
 * Double-tap never removes a gg; the pill button still toggles.
 */
export function GgPost({
  postId,
  liked,
  count,
  author,
  zone = true,
  className,
  children,
}: {
  postId: number;
  liked: boolean;
  count: number;
  author?: string | null;
  /** false = state only (the button outside a card, e.g. on the GP rail). */
  zone?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const [state, setState] = useOptimistic({ liked, count });
  const [bumps, setBumps] = useState(0);
  const [, startTransition] = useTransition();
  const counter = useRef<HTMLSpanElement>(null);
  const last = useRef<{ t: number; x: number; y: number } | null>(null);
  const flying = useRef(false);

  const commit = useCallback(
    (like: boolean) => {
      if (like) setBumps((b) => b + 1);
      startTransition(async () => {
        setState((s) => ({ liked: like, count: s.count + (like ? 1 : -1) }));
        await toggleLike(postId, like);
      });
    },
    [postId, setState],
  );

  const toggle = useCallback(() => {
    if (!state.liked) tap(10);
    commit(!state.liked);
  }, [commit, state.liked]);

  const give = (x: number, y: number) => {
    if (state.liked || flying.current) {
      ggBurst(x, y, { first: false });
      return;
    }
    flying.current = true;
    tap(12);
    ggBurst(x, y, {
      first: true,
      target: counter.current,
      onLand: () => {
        flying.current = false;
        commit(true);
        if (author) ggToast(`+1 gg to ${author}`);
      },
    });
  };

  const value: Gg = { liked: state.liked, count: state.count, bumps, toggle, counter };
  if (!zone) return <GgContext value={value}>{children}</GgContext>;

  return (
    <GgContext value={value}>
      <div
        className={className}
        style={{ touchAction: "manipulation" }}
        onMouseDown={(e) => {
          // Stop the second click of a double-click from selecting a word.
          if (e.detail > 1 && !(e.target as HTMLElement).closest(INTERACTIVE)) e.preventDefault();
        }}
        onPointerUp={(e) => {
          if (e.button !== 0 || (e.target as HTMLElement).closest(INTERACTIVE)) {
            last.current = null;
            return;
          }
          const now = e.timeStamp;
          const p = last.current;
          if (p && now - p.t < WINDOW_MS && Math.hypot(e.clientX - p.x, e.clientY - p.y) < SLOP_PX) {
            last.current = null;
            give(e.clientX, e.clientY);
          } else {
            last.current = { t: now, x: e.clientX, y: e.clientY };
          }
        }}
      >
        {children}
      </div>
    </GgContext>
  );
}
