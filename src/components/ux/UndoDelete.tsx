"use client";

import { useRef } from "react";
import { undoable } from "@/lib/toast";

/**
 * Delete with Undo instead of an "Are you sure?" step: the item disappears at once, a toast
 * offers Undo for 5 seconds, and only then the delete is sent.
 * `target` is a CSS selector for the closest element to hide (the card or the reply row).
 */
export function UndoDelete({
  action,
  target,
  text,
  label = "Delete",
  className = "h-9 px-2 font-mono text-[11px] tracking-wider text-muted uppercase hover:text-frost",
  afterCommit,
}: {
  action: () => Promise<unknown>;
  target: string;
  text: string;
  label?: string;
  className?: string;
  afterCommit?: () => void;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  return (
    <button
      ref={ref}
      type="button"
      className={className}
      onClick={() => {
        const el = ref.current?.closest<HTMLElement>(target);
        undoable({
          text,
          hide: () => {
            if (!el) return () => {};
            const prev = el.style.display;
            el.style.display = "none";
            return () => {
              el.style.display = prev;
            };
          },
          commit: async () => {
            const r = (await action()) as { error?: string } | void;
            if (r && r.error) throw new Error(r.error);
            afterCommit?.();
          },
        });
      }}
    >
      {label}
    </button>
  );
}
