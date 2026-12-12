"use client";

import { useEffect, useState } from "react";

/**
 * Keyboard triage for the flags queue: J / K move between flags, H hides the content,
 * D dismisses, O opens it, S jumps to the suspend reason. ? shows the keys.
 * Works on cards marked data-flag; each card marks its buttons with data-key.
 */
export function FlagHotkeys() {
  const [help, setHelp] = useState(false);
  useEffect(() => {
    let i = -1;
    const cards = () => [...document.querySelectorAll<HTMLElement>("[data-flag]")];
    const focus = (n: number) => {
      const list = cards();
      if (!list.length) return;
      i = Math.max(0, Math.min(list.length - 1, n));
      list.forEach((c, k) => c.toggleAttribute("data-current", k === i));
      list[i].scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    };
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || t.closest("input, textarea, select, [contenteditable]")) return;
      const k = e.key.toLowerCase();
      if (k === "?") return setHelp((h) => !h);
      if (k === "escape") return setHelp(false);
      if (k === "j") return focus(i + 1);
      if (k === "k") return focus(i - 1);
      const card = cards()[i];
      if (!card) return;
      const hit = card.querySelector<HTMLElement>(`[data-key="${k}"]`);
      if (!hit) return;
      e.preventDefault();
      if (hit instanceof HTMLInputElement || hit instanceof HTMLTextAreaElement) hit.focus();
      else hit.click();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <div className="mb-4 flex items-center justify-between gap-3 text-xs text-muted">
      <span>
        Keyboard: <kbd className="kbd">J</kbd> <kbd className="kbd">K</kbd> move · <kbd className="kbd">H</kbd> hide · <kbd className="kbd">D</kbd> dismiss · <kbd className="kbd">O</kbd> open ·{" "}
        <kbd className="kbd">S</kbd> suspend reason
      </span>
      <button type="button" onClick={() => setHelp((h) => !h)} className="underline hover:text-frost">
        {help ? "Hide keys" : "All keys"}
      </button>
      {help && (
        <div role="dialog" aria-label="Keyboard shortcuts" className="glass fixed right-4 bottom-28 z-40 w-64 space-y-1 rounded-[20px] p-4 text-sm text-frost">
          {[
            ["J / K", "Next / previous flag"],
            ["H", "Hide the content"],
            ["D", "Dismiss the flag"],
            ["O", "Open the content"],
            ["S", "Type a suspend reason"],
            ["?", "Show or hide this"],
          ].map(([a, b]) => (
            <p key={a} className="flex justify-between gap-3">
              <kbd className="kbd">{a}</kbd>
              <span className="text-muted">{b}</span>
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
