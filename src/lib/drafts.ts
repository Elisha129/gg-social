"use client";

import { useEffect } from "react";

/**
 * Auto drafts: every keystroke in a composer is kept in this browser, so a closed tab,
 * a dead battery or a mis-tap never loses a post. Drafts older than 7 days are dropped.
 */
const PREFIX = "gg:draft:";
const WEEK = 7 * 86_400_000;
export const DRAFT_EVENT = "gg:drafts";

type Stored = { v: string; at: number; meta?: Record<string, string> };

export function readDraft(key: string): Stored | null {
  try {
    const s = JSON.parse(localStorage.getItem(PREFIX + key) ?? "null") as Stored | null;
    if (!s || !s.v || Date.now() - s.at > WEEK) return null;
    return s;
  } catch {
    return null;
  }
}

export function writeDraft(key: string, v: string, meta?: Record<string, string>) {
  try {
    if (v.trim()) localStorage.setItem(PREFIX + key, JSON.stringify({ v, at: Date.now(), meta } satisfies Stored));
    else localStorage.removeItem(PREFIX + key);
    window.dispatchEvent(new Event(DRAFT_EVENT));
  } catch {}
}

export function clearDraft(key: string) {
  writeDraft(key, "");
}

/**
 * Wires an uncontrolled <input>/<textarea> to a draft: fills it on mount (if empty) and saves on
 * every input. Call clearDraft(key) after a successful send.
 */
export function useDraftField(ref: React.RefObject<HTMLInputElement | HTMLTextAreaElement | null>, key: string, onRestore?: (v: string) => void) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const d = readDraft(key);
    if (d && !el.value) {
      el.value = d.v;
      onRestore?.(d.v);
    }
    const save = () => writeDraft(key, el.value);
    el.addEventListener("input", save);
    return () => el.removeEventListener("input", save);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref, key]);
}
