"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { ProfileLite } from "@/lib/types";
import { Avatar } from "./Avatar";
import { LinkPending } from "./LinkPending";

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
  
  return (
    <>
      {/* Scrim under the dock: content scrolls into a fade, never a hard cut behind the glass. */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 bottom-0 z-30 h-28 bg-[linear-gradient(180deg,transparent,rgb(8_7_15/.92)_70%)] transition-opacity duration-300"
        style={{ opacity: hidden && !sheet ? 0 : 1 }}
      />
      <nav
        aria-label="Primary"
        className="fixed inset-x-0 z-40 flex justify-center px-3 transition-transform duration-300 ease-[var(--ease-out)]"
        style={{
          bottom: "calc(env(safe-area-inset-bottom) + 12px)",
          transform: hidden && !sheet ? "translateY(140%)" : undefined,
        }}
      >
        <ul data-spot className="glass flex h-[68px] w-full max-w-[460px] items-center justify-between rounded-full px-2 shadow-[0_20px_50px_-12px_rgb(8_7_15/.9),0_0_40px_-10px_rgb(139_61_255/.45)]">
          {ITEMS.map((it) =>
            it.href === "+" ? (
              <li key="+">
                <button
                  type="button"
                  aria-label="Create"
                  aria-expanded={sheet}
                  onClick={() => setSheet((s) => !s)}
                  className="press grid size-[52px] place-items-center rounded-full text-white shadow-[0_0_30px_rgb(255_46_136/.55),inset_0_1px_0_rgb(255_255_255/.4)]"
                  style={{ background: "linear-gradient(135deg, #ff2e88 0%, #b07bff 100%)" }}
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
                  className={`press relative flex h-11 min-w-14 items-center justify-center rounded-full px-3.5 font-display text-[15px] font-black tracking-[0.06em] uppercase transition-colors ${
                    active(it.href) ? "bg-frost/10 text-frost" : "text-muted hover:text-frost"
                  }`}
                  style={{ fontStretch: "80%" }}
                >
                  {it.label}
                  <LinkPending />
                  {active(it.href) && <span aria-hidden className="absolute -bottom-[7px] left-1/2 h-[3px] w-6 -translate-x-1/2 rounded-full bg-cyan shadow-[0_0_12px_rgb(25_230_255/.9)]" />}
                </Link>
              </li>
            ),
          )}
          <li>
            <Link
              href={meHref}
              aria-label="Your profile"
              aria-current={active(meHref) ? "page" : undefined}
              className="press relative grid size-12 place-items-center rounded-full"
            >
              <Avatar profile={me} size="sm" ring={active(meHref) ? "story" : undefined} />
              <LinkPending />
            </Link>
          </li>
        </ul>
      </nav>

      {sheet && <CreateSheet onClose={() => setSheet(false)} />}
    </>
  );
}

const CREATE = [
  { key: "post", title: "Post", hint: "A win, a tip, a take. Add an image, tag the game.", href: "/create?type=post", ready: true },
  { key: "gp", title: "GP", hint: "A gameplay clip, up to 60 seconds.", href: "/create?type=gp", ready: true },
  { key: "story", title: "Story", hint: "A photo or clip. Gone in 24 hours.", href: "/create?type=story", ready: true },
  { key: "onair", title: "On Air", hint: "Go live with your Twitch, YouTube or Kick stream.", href: "/onair", ready: true },
] as const satisfies readonly { key: string; title: string; hint: string; href: string | null; ready: boolean }[];

function CreateSheet({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-30" role="dialog" aria-modal="true" aria-label="Create">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-void/70 backdrop-blur-[2px]" />
      <div
        className="absolute inset-x-0 mx-auto w-full max-w-[440px] px-3"
        style={{ bottom: "calc(env(safe-area-inset-bottom) + 92px)", animation: "rise 280ms var(--ease-out) both" }}
      >
        <div data-spot className="glass rounded-[28px] bg-[#120f22]/95 p-2 shadow-[0_30px_80px_-20px_rgb(8_7_15/.95)]">
          <p className="eyebrow px-3 pt-2 pb-1">Create</p>
          <ul>
            {CREATE.map((c, i) => {
              const inner = (
                <>
                  <span className="font-mono text-xs text-muted">0{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className={`type-title block text-4xl ${c.ready ? "text-holo" : ""}`}>{c.title}</span>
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
                    <Link href={c.href} onClick={onClose} className="press flex items-center gap-4 rounded-[20px] px-4 py-3.5 hover:bg-frost/5">
                      {inner}
                    </Link>
                  ) : (
                    <div aria-disabled className="flex items-center gap-4 rounded-[20px] px-4 py-3.5 opacity-60">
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
