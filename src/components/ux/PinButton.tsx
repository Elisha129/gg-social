"use client";

import { useTransition } from "react";
import { pinComment } from "@/app/ux/actions";
import { toast } from "@/lib/toast";

/** "Pin a comment": the post's author pins the best reply to the top of the thread. */
export function PinButton({ postId, commentId, pinned }: { postId: number; commentId: number; pinned: boolean }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await pinComment(postId, pinned ? null : commentId);
          if (r.error) toast({ text: r.error, tone: "error" });
          else toast({ text: pinned ? "Unpinned" : "Pinned to the top", action: { label: "Undo", run: () => void pinComment(postId, pinned ? commentId : null) } });
        })
      }
      className="text-xs text-muted hover:text-frost disabled:opacity-50"
    >
      {pinned ? "Unpin" : "Pin"}
    </button>
  );
}
