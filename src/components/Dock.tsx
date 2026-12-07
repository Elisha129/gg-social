"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { ProfileLite } from "@/lib/types";
import { Avatar } from "./Avatar";

const ITEMS = [
  { href: "/feed", label: "Feed" },
  { href: "/gps", label: "GP's" },
  { href: "+", label: "+" },
  { href: "/search", label: "Find" },
] as const;

/**
 * Floating dock: bold text labels, a white "+" and the player's own avatar.
 * Hides on scroll down, returns on scroll up (always shown near the top).
 */
export function Dock({ me }: { me: ProfileLite | null }) {
  const path = usePathname();
  const [hidden, setHidden] = useState(false);
  const [sheet, setSheet] = useState(false);
  const last = useRef(0);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      const d = y - last.current;
      if (y < 80 || d < -8) setHidden(false);
      else if (d > 24) setHidden(true);
      if (Math.abs(d) > 8) last.current = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!sheet) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSheet(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sheet]);

  const active = (href: string) => path === href || path.startsWith(href + "/");
  const meHref = me ? `/u/${me.username}` : "/settings";
  const onGps = path.startsWith("/gps");

  return (
    <>
      <nav
        aria-label="Primary"
        className="fixed inset-x-0 z-40 flex justify-center px-3 transition-transform duration-300 ease-[var(--ease-out)]"
        style={{
          bottom: "calc(env(safe-area-inset-bottom) + 12px)",
          transform: hidden && !sheet ? "translateY(140%)" : undefined,
        }}
      >
        <ul className={`flex h-16 w-full max-w-[440px] items-center justify-between rounded-full px-2 ${onGps ? "bg-void/70 backdrop-blur-xl" : "dock-glass"}`}>
          {ITEMS.map((it) =>
            it.href === "+" ? (
              <li key="+">
                <button
                  type="button"
                  aria-label="Create"
                  aria-expanded={sheet}
                  onClick={() => setSheet((s) => !s)}
                  className="press grid size-12 place-items-center rounded-full bg-frost text-void hover:bg-white"
                >
                  <svg viewBox="0 0 24 24" className={`size-6 transition-transform duration-200 ${sheet ? "rotate-45" : ""}`} aria-hidden>
                    <path d="M12 4v16M4 12h16" stroke="currentColor" strokeWidth="2.6" strokeLinecap="square" />
                  </svg>
                </button>
              </li>
            ) : (
              <li key={it.href}>
                <Link
                  href={it.href}
                  aria-current={active(it.href) ? "page" : undefined}
                  className={`press relative flex h-12 min-w-14 items-center justify-center px-3 font-display text-[15px] font-black tracking-[0.06em] uppercase ${
                    active(it.href) ? "text-frost" : "text-muted hover:text-frost"
                  }`}
                  style={{ fontStretch: "80%" }}
                >
                  {it.label}
                  {active(it.href) && <span aria-hidden className="absolute bottom-1.5 left-1/2 size-1 -translate-x-1/2 bg-cyan" />}
                </Link>
              </li>
            ),
          )}
          <li>
            <Link
              href={meHref}
              aria-label="Your profile"
              aria-current={active(meHref) ? "page" : undefined}
              className="press grid size-12 place-items-center rounded-full"
            >
              <Avatar profile={me} size="sm" ring={active(meHref) ? "story" : undefined} />
            </Link>
          </li>
        </ul>
      </nav>

      {sheet && <CreateSheet onClose={() => setSheet(false)} />}
    </>
  );
}

const CREATE = [
  { key: "post", title: "Post", hint: "A win, a tip, a take. Tag the game.", href: "/feed?compose=1", ready: true },
  { key: "gp", title: "GP", hint: "A gameplay clip, up to 60 seconds.", href: null, ready: false },
  { key: "story", title: "Story", hint: "Gone in 24 hours.", href: null, ready: false },
] as const;

function CreateSheet({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-30" role="dialog" aria-modal="true" aria-label="Create">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-void/70 backdrop-blur-[2px]" />
      <div
        className="absolute inset-x-0 mx-auto w-full max-w-[440px] px-3"
        style={{ bottom: "calc(env(safe-area-inset-bottom) + 92px)", animation: "rise 280ms var(--ease-out) both" }}
      >
        <div className="cut bg-surface p-2" style={{ boxShadow: "inset 0 0 0 1px var(--color-line)" }}>
          <p className="eyebrow px-3 pt-2 pb-1">Create</p>
          <ul>
            {CREATE.map((c, i) => {
              const inner = (
                <>
                  <span className="font-mono text-xs text-muted">0{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="type-title block text-3xl">{c.title}</span>
                    <span className="block text-sm text-muted">{c.hint}</span>
                  </span>
                  {c.ready ? (
                    <svg viewBox="0 0 24 24" className="size-5 text-muted" aria-hidden>
                      <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2" />
                    </svg>
                  ) : (
                    <span className="font-pixel text-xs text-cyan">SOON</span>
                  )}
                </>
              );
              return (
                <li key={c.key}>
                  {c.ready && c.href ? (
                    <Link href={c.href} onClick={onClose} className="press flex items-center gap-4 px-3 py-3 hover:bg-raised">
                      {inner}
                    </Link>
                  ) : (
                    <div aria-disabled className="flex items-center gap-4 px-3 py-3 opacity-60">
                      {inner}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}
