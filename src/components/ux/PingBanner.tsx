"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import type { LivePing } from "@/lib/data";

const VERB: Record<LivePing["kind"], string> = {
  gg: "gave you gg",
  reply: "replied to your post",
  mention: "mentioned you",
  follow: "scouted you",
  ally: "is now your ally",
  ally_ask: "wants to be your ally",
};

/** How often to ask for new pings while the tab is visible. */
const POLL_MS = 15_000;
/** How long a banner stays before it slides away on its own. */
const SHOW_MS = 5_500;
/** More than this many at once: one summary banner ("5 new pings") instead of a queue. */
const MAX_QUEUE = 3;
const SINCE_KEY = "gg:pings-live-since";

type Banner = { key: string; ping?: LivePing; summary?: { count: number; who: LivePing["who"][] } };

/**
 * Live Pings as a top banner, like a phone notification: slides down from the top, tap to open
 * the post or player, swipe up (or wait) to dismiss. One at a time; a burst becomes one summary.
 * Polls a cheap endpoint only while the tab is visible. Never shows on /pings itself.
 */
export function PingBanner() {
  const router = useRouter();
  const pathname = usePathname();
  const [queue, setQueue] = useState<Banner[]>([]);
  const [leaving, setLeaving] = useState(false);
  const [drag, setDrag] = useState(0);
  const seen = useRef(new Set<string>());
  const onPings = useRef(false);

  // --- polling ---------------------------------------------------------------
  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const poll = async () => {
      if (timer) clearTimeout(timer);
      if (document.visibilityState !== "visible") return;
      try {
        const since = localStorage.getItem(SINCE_KEY);
        const res = await fetch(`/api/pings/live${since ? `?since=${encodeURIComponent(since)}` : ""}`, { cache: "no-store" });
        if (res.ok && !stop) {
          const { now, items } = (await res.json()) as { now: string; items: LivePing[] };
          localStorage.setItem(SINCE_KEY, now);
          const fresh = items.filter((p) => !seen.current.has(p.id));
          fresh.forEach((p) => seen.current.add(p.id));
          if (fresh.length && !onPings.current) {
            const add: Banner[] =
              fresh.length > MAX_QUEUE
                ? [{ key: `sum:${now}`, summary: { count: fresh.length, who: fresh.map((p) => p.who).filter(Boolean).slice(0, 3) } }]
                : fresh.reverse().map((p) => ({ key: p.id, ping: p }));
            setQueue((q) => (q.length + add.length > MAX_QUEUE ? [...q.slice(0, 1), ...add].slice(0, MAX_QUEUE) : [...q, ...add]));
          }
        }
      } catch {
        // Offline or a deploy in progress: try again next round.
      }
      if (!stop) timer = setTimeout(poll, POLL_MS);
    };
    void poll();
    const onVisible = () => document.visibilityState === "visible" && void poll();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      stop = true;
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, []);

  // Opening Pings clears whatever is waiting: it's all on that page.
  useEffect(() => {
    onPings.current = pathname === "/pings";
    if (onPings.current) setQueue([]);
  }, [pathname]);

  const current = queue[0] ?? null;

  const dismiss = useCallback(() => {
    setLeaving(true);
    setTimeout(() => {
      setQueue((q) => q.slice(1));
      setLeaving(false);
      setDrag(0);
    }, 260);
  }, []);

  // --- auto dismiss (paused while touched or hovered) -------------------------
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (!current || held || leaving) return;
    const t = setTimeout(dismiss, SHOW_MS);
    return () => clearTimeout(t);
  }, [current, held, leaving, dismiss]);

  useEffect(() => {
    if (!current) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && dismiss();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [current, dismiss]);

  // --- swipe up to dismiss, tap to open --------------------------------------
  const start = useRef<{ y: number; t: number; moved: boolean } | null>(null);
  const open = () => {
    if (!current) return;
    const href = current.ping?.href ?? "/pings";
    dismiss();
    router.push(href);
  };
  const onDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("[data-close]")) return;
    start.current = { y: e.clientY, t: Date.now(), moved: false };
    setHeld(true);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    if (!start.current) return;
    const dy = e.clientY - start.current.y;
    if (Math.abs(dy) > 6) start.current.moved = true;
    // Up follows the finger; down gives a little rubber band.
    setDrag(dy < 0 ? dy : Math.min(dy * 0.25, 18));
  };
  const onUp = (e: React.PointerEvent) => {
    const s = start.current;
    start.current = null;
    setHeld(false);
    if (!s) return;
    const dy = e.clientY - s.y;
    const fast = dy / Math.max(1, Date.now() - s.t) < -0.5;
    if (dy < -40 || (fast && dy < -12)) dismiss();
    else if (!s.moved) open();
    else setDrag(0);
  };

  if (!current) return null;
  const p = current.ping;
  const who = p?.who ?? null;
  const more = queue.length - 1;

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[80] flex justify-center px-3 pt-[calc(env(safe-area-inset-top)+0.5rem)]">
      <div
        key={current.key}
        role="status"
        aria-live="polite"
        className={`ping-banner pointer-events-auto relative w-full max-w-md ${leaving ? "ping-banner-out" : ""}`}
        style={drag ? { transform: `translateY(${drag}px)`, transition: "none", opacity: drag < 0 ? Math.max(0.3, 1 + drag / 140) : 1 } : undefined}
        onMouseEnter={() => setHeld(true)}
        onMouseLeave={() => !start.current && setHeld(false)}
      >
        {/* The next banners peek out underneath, like a stack of notifications. */}
        {more > 0 && <div aria-hidden className="absolute inset-x-4 -bottom-1.5 h-4 rounded-b-[18px] bg-[rgb(26_21_48/.9)] ring-1 ring-frost/10" />}
        <div
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={() => {
            start.current = null;
            setHeld(false);
            setDrag(0);
          }}
          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), open())}
          tabIndex={0}
          aria-label={p ? `${who?.display_name ?? "Someone"} ${VERB[p.kind]}. Open.` : `${current.summary!.count} new pings. Open Pings.`}
          className="group relative flex cursor-pointer touch-none items-center gap-3 rounded-[22px] bg-[rgb(26_21_48/.97)] p-3 pe-4 shadow-[0_18px_50px_-12px_rgb(0_0_0/.75)] ring-1 ring-frost/[.12] backdrop-blur-2xl select-none focus-visible:ring-2 focus-visible:ring-cyan focus-visible:outline-none"
        >
          {p ? (
            <Avatar profile={who} size="md" />
          ) : (
            <span className="flex -space-x-3">
              {current.summary!.who.map((w, i) => (
                <span key={w?.id ?? i} className="rounded-full ring-2 ring-surface">
                  <Avatar profile={w} size="sm" />
                </span>
              ))}
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2 font-mono text-[10px] font-bold tracking-[0.18em] text-muted uppercase">
              <span className="text-cyan">Pings</span>
              <span aria-hidden>·</span>
              <span>now</span>
              {more > 0 && <span className="num ms-auto rounded-full bg-cyan/15 px-1.5 text-cyan ring-1 ring-cyan/40">+{more}</span>}
            </span>
            {p ? (
              <>
                <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-sm">
                  <span className="truncate font-bold" dir="auto">{who?.display_name ?? "Someone"}</span>
                  {who?.is_verified && <VerifiedBadge />}
                  <span className="shrink-0 text-frost/75">{VERB[p.kind]}</span>
                </span>
                {p.text && (
                  <span className="mt-0.5 block truncate text-sm text-muted" dir="auto">
                    {p.text}
                  </span>
                )}
              </>
            ) : (
              <span className="mt-0.5 block text-sm">
                <span className="num font-bold text-cyan">{current.summary!.count}</span> new pings while you played
              </span>
            )}
          </span>
          <button
            type="button"
            data-close
            onClick={(e) => {
              e.stopPropagation();
              dismiss();
            }}
            aria-label="Dismiss"
            className="grid size-8 shrink-0 place-items-center rounded-full text-muted opacity-60 hover:bg-raised hover:text-frost hover:opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
          >
            <svg viewBox="0 0 20 20" className="size-4" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M5 5l10 10M15 5L5 15" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
