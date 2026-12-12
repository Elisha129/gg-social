"use client";

import { useRef } from "react";
import { hidePost, muteGame } from "@/app/ux/actions";
import { toast } from "@/lib/toast";

/**
 * "Less of this": one tap hides the post (or mutes its game) from my feeds, with Undo.
 * No dialog, no reason to type: the feed just gets better.
 */
export function LessOfThis({ postId, game }: { postId: number; game: { id: number; name: string } | null }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const card = () => ref.current?.closest<HTMLElement>("article, [data-post-root]") ?? null;

  const hide = async (kind: "post" | "game") => {
    ref.current?.removeAttribute("open");
    const targets =
      kind === "game" && game
        ? [...document.querySelectorAll<HTMLElement>(`[data-game-id="${game.id}"]`)].map((n) => n.closest<HTMLElement>("article") ?? n)
        : [card()].filter((n): n is HTMLElement => Boolean(n));
    targets.forEach((el) => (el.style.display = "none"));
    const restore = () => targets.forEach((el) => (el.style.display = ""));
    const r = kind === "game" && game ? await muteGame(game.id) : await hidePost(postId);
    if (r.error) {
      restore();
      toast({ text: r.error, tone: "error" });
      return;
    }
    toast({
      text: kind === "game" && game ? `Muted ${game.name} in your feed` : "Post hidden. You'll see less like it.",
      action: {
        label: "Undo",
        run: () => {
          restore();
          void (kind === "game" && game ? muteGame(game.id, false) : hidePost(postId, false));
        },
      },
    });
  };

  return (
    <details ref={ref} className="relative">
      <summary className="flex h-9 cursor-pointer list-none items-center px-2 font-mono text-[11px] tracking-wider text-muted uppercase hover:text-frost [&::-webkit-details-marker]:hidden">
        Less
      </summary>
      <div className="glass absolute right-0 bottom-10 z-20 w-56 overflow-hidden rounded-2xl p-1 ring-1 ring-frost/10">
        <button type="button" onClick={() => hide("post")} className="block w-full rounded-xl px-3 py-2.5 text-left text-sm hover:bg-raised">
          Hide this post
        </button>
        {game && (
          <button type="button" onClick={() => hide("game")} className="block w-full truncate rounded-xl px-3 py-2.5 text-left text-sm hover:bg-raised">
            Less {game.name}
          </button>
        )}
      </div>
    </details>
  );
}
