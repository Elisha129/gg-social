"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const KEY = "gg:recentSearches";

function read(): string[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]") as string[];
  } catch {
    return [];
  }
}

/** Remembers the current search and shows the last few as one-tap chips when the box is empty. */
export function RecentSearches({ q }: { q: string }) {
  const [list, setList] = useState<string[]>([]);
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      let l = read();
      if (q) {
        l = [q, ...l.filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 6);
        localStorage.setItem(KEY, JSON.stringify(l));
      }
      setList(l);
    });
    return () => cancelAnimationFrame(id);
  }, [q]);
  if (q || list.length === 0) return null;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <span className="font-mono text-[11px] tracking-[0.16em] text-muted uppercase">Recent</span>
      {list.map((s) => (
        <Link key={s} href={`/search?q=${encodeURIComponent(s)}`} className="rounded-full px-3 py-1 text-sm text-frost/90 ring-1 ring-frost/15 hover:bg-raised">
          {s}
        </Link>
      ))}
      <button
        type="button"
        onClick={() => {
          localStorage.removeItem(KEY);
          setList([]);
        }}
        className="font-mono text-[11px] text-muted uppercase hover:text-frost"
      >
        Clear
      </button>
    </div>
  );
}
