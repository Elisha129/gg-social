"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { mentionSuggest } from "@/app/ux/actions";

type Hit = { username: string; display_name: string; avatar_url: string | null };

/**
 * "@ autocomplete": type @ and a few letters in a reply or post, pick a player, done.
 * Attach to any <input> or <textarea> by ref. Arrow keys move, Enter or Tab picks, Esc closes.
 */
export function MentionMenu({ field }: { field: RefObject<HTMLInputElement | HTMLTextAreaElement | null> }) {
  const [hits, setHits] = useState<Hit[]>([]);
  const [active, setActive] = useState(0);
  const query = useRef<{ start: number; term: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const el = field.current;
    if (!el) return;
    const close = () => setHits([]);
    const onInput = () => {
      const caret = el.selectionStart ?? el.value.length;
      const m = /(^|\s)@([a-z0-9_]{1,20})$/i.exec(el.value.slice(0, caret));
      if (timer.current) clearTimeout(timer.current);
      if (!m) {
        query.current = null;
        close();
        return;
      }
      query.current = { start: caret - m[2].length, term: m[2] };
      const term = m[2];
      timer.current = setTimeout(async () => {
        const r = await mentionSuggest(term);
        if (query.current?.term === term) {
          setHits(r);
          setActive(0);
        }
      }, 160);
    };
    el.addEventListener("input", onInput);
    el.addEventListener("blur", () => setTimeout(close, 150));
    return () => {
      el.removeEventListener("input", onInput);
      if (timer.current) clearTimeout(timer.current);
    };
  }, [field]);

  const pick = (h: Hit) => {
    const el = field.current;
    const q = query.current;
    if (!el || !q) return;
    const caret = q.start + q.term.length;
    const next = `${el.value.slice(0, q.start)}${h.username} ${el.value.slice(caret)}`;
    // Set through the native setter so React and the draft saver both see the change.
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(el, next);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    const pos = q.start + h.username.length + 1;
    el.setSelectionRange(pos, pos);
    el.focus();
    query.current = null;
    setHits([]);
  };

  useEffect(() => {
    const el = field.current;
    if (!el || hits.length === 0) return;
    const onKey = (e: Event) => {
      const k = (e as KeyboardEvent).key;
      if (k === "ArrowDown" || k === "ArrowUp") {
        e.preventDefault();
        setActive((a) => (a + (k === "ArrowDown" ? 1 : hits.length - 1)) % hits.length);
      } else if (k === "Enter" || k === "Tab") {
        e.preventDefault();
        pick(hits[active]);
      } else if (k === "Escape") {
        setHits([]);
      }
    };
    el.addEventListener("keydown", onKey);
    return () => el.removeEventListener("keydown", onKey);
  });

  if (hits.length === 0) return null;
  return (
    <ul role="listbox" aria-label="Mention a player" className="glass absolute top-full left-0 z-30 mt-1 w-64 overflow-hidden rounded-2xl p-1 ring-1 ring-frost/10">
      {hits.map((h, i) => (
        <li key={h.username} role="option" aria-selected={i === active}>
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              pick(h);
            }}
            className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left ${i === active ? "bg-raised" : "hover:bg-raised"}`}
          >
            <span className="min-w-0 flex-1 truncate text-sm text-frost">{h.display_name}</span>
            <span className="font-mono text-xs text-cyan">@{h.username}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
