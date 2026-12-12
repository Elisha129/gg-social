"use client";

import { useRef, useState } from "react";
import { addComment } from "@/app/actions";
import { toast } from "@/lib/toast";

/**
 * "Story reply": answer a story without leaving it. The reply lands as a reply ping for the
 * author. Typing pauses the story.
 */
export function StoryReply({ storyId, to, onFocusChange }: { storyId: number; to: string; onFocusChange: (on: boolean) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onSubmit={async (e) => {
        e.preventDefault();
        const body = ref.current?.value.trim() ?? "";
        if (!body || busy) return;
        setBusy(true);
        const fd = new FormData();
        fd.set("body", body);
        const r = await addComment(storyId, {}, fd);
        setBusy(false);
        if (r.ok) {
          if (ref.current) ref.current.value = "";
          ref.current?.blur();
          toast({ text: `Sent to ${to}` });
        } else toast({ text: r.error ?? "Couldn't send. Try again.", tone: "error" });
      }}
      className="glass flex h-12 items-center gap-2 rounded-full ps-4 pe-1.5"
    >
      <input
        ref={ref}
        maxLength={500}
        dir="auto"
        enterKeyHint="send"
        placeholder={`Reply to ${to}`}
        aria-label={`Reply to ${to}`}
        onFocus={() => onFocusChange(true)}
        onBlur={() => onFocusChange(false)}
        className="min-w-0 flex-1 bg-transparent text-[15px] text-frost placeholder:text-frost/60 focus:outline-none"
      />
      <button type="submit" disabled={busy} className="h-9 rounded-full bg-frost px-4 font-display text-xs font-black tracking-[0.1em] text-void uppercase disabled:opacity-50">
        {busy ? "..." : "Send"}
      </button>
    </form>
  );
}
