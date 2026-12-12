"use client";

/**
 * Tiny global toast bus. Any client component calls toast(); <Toaster /> in the root layout
 * renders it. The Toaster lives above page navigations, so an "Undo" window keeps running
 * when the player moves to another page.
 */
export type ToastInput = {
  text: string;
  /** Optional button, e.g. Undo or Retry. */
  action?: { label: string; run: () => void };
  /** Runs when the toast closes without its action being pressed (commit a deferred delete). */
  onExpire?: () => void;
  /** ms, default 5000. */
  duration?: number;
  tone?: "info" | "error";
};

export const TOAST_EVENT = "gg:toast";

export function toast(t: ToastInput) {
  window.dispatchEvent(new CustomEvent<ToastInput>(TOAST_EVENT, { detail: t }));
}

/**
 * Undo instead of "Are you sure?": hide the thing now, commit after the toast closes.
 * `hide` must return a function that puts it back.
 */
export function undoable({ text, hide, commit, duration = 5000 }: { text: string; hide: () => () => void; commit: () => Promise<unknown>; duration?: number }) {
  const restore = hide();
  toast({
    text,
    duration,
    action: { label: "Undo", run: restore },
    onExpire: () => {
      commit().catch(() => {
        restore();
        toast({ text: "Couldn't finish that. It's back.", tone: "error" });
      });
    },
  });
}
