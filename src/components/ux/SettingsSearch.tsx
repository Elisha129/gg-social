"use client";

import { useEffect, useState } from "react";

/**
 * Search box for Settings: filters the page's sections as you type (title, labels and
 * data-keywords). Matching sections stay, the rest hide. Esc clears.
 */
export function SettingsSearch({ root = "[data-settings-root]" }: { root?: string }) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<number | null>(null);

  const apply = (value: string) => {
    const box = document.querySelector(root);
    if (!box) return null;
    const term = value.trim().toLowerCase();
    let n = 0;
    for (const s of box.querySelectorAll<HTMLElement>("section")) {
      const text = `${s.textContent ?? ""} ${s.dataset.keywords ?? ""}`.toLowerCase();
      const show = !term || term.split(/\s+/).every((w) => text.includes(w));
      s.hidden = !show;
      if (show) n++;
    }
    // Group headings (e.g. "Account") hide when nothing under them matches.
    box.querySelectorAll<HTMLElement>("[data-settings-group]").forEach((g) => {
      g.hidden = Boolean(term) && ![...g.querySelectorAll<HTMLElement>("section")].some((s) => !s.hidden);
    });
    return term ? n : null;
  };
  const change = (value: string) => {
    setQ(value);
    setHits(apply(value));
  };
  // Leaving the page with a filter on: show everything again.
  useEffect(() => () => void apply(""), []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="sticky top-16 z-10 mt-4 sm:mt-6">
      <label data-spot className="glass flex h-12 items-center gap-3 rounded-full px-5 focus-within:shadow-[0_0_0_2px_var(--color-cyan)]">
        <svg viewBox="0 0 24 24" className="size-4 shrink-0 text-muted" aria-hidden>
          <circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M15.5 15.5L21 21" stroke="currentColor" strokeWidth="2" />
        </svg>
        <input
          type="search"
          value={q}
          onChange={(e) => change(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && change("")}
          placeholder="Search settings: password, Steam, platforms…"
          aria-label="Search settings"
          className="h-full flex-1 bg-transparent text-base text-frost placeholder:text-muted/70 focus:outline-none"
        />
        {hits != null && <span className="num shrink-0 text-xs text-muted" role="status">{hits === 0 ? "No match" : `${hits} found`}</span>}
      </label>
    </div>
  );
}
