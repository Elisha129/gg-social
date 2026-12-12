"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";

const KEY = "gg:scroll";
type Saved = Record<string, { y: number; boxes?: Record<string, number> }>;

function read(): Saved {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? "{}") as Saved;
  } catch {
    return {};
  }
}

/**
 * Keep my place: going Back to the feed (or GP's, Find, a profile) lands exactly where the player
 * left it, even though the page streams in again. Saves the window scroll and every
 * [data-scroll-memory] box per URL; restores only on Back/Forward, never on a fresh tap.
 */
function Inner() {
  const path = usePathname();
  const search = useSearchParams().toString();
  const url = path + (search ? `?${search}` : "");

  useEffect(() => {
    let raf = 0;
    // Once the player taps a link (or goes Back) the position is frozen: the new page's own
    // scroll-to-top must not overwrite where they were.
    let frozen = false;
    const saveNow = () => {
      const all = read();
      const boxes: Record<string, number> = {};
      document.querySelectorAll<HTMLElement>("[data-scroll-memory]").forEach((el) => (boxes[el.dataset.scrollMemory!] = el.scrollTop));
      delete all[url];
      all[url] = { y: window.scrollY, boxes };
      // Keep the store small: the 30 most recent pages.
      const keys = Object.keys(all);
      if (keys.length > 30) delete all[keys[0]];
      try {
        sessionStorage.setItem(KEY, JSON.stringify(all));
      } catch {}
    };
    const onScroll = () => {
      if (frozen) return;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(saveNow);
    };
    const freeze = (e: Event) => {
      if (e.type === "click" && !(e.target as Element | null)?.closest?.("a[href]")) return;
      if (!frozen) saveNow();
      frozen = true;
      // A link that did not navigate (menus, same-page anchors) unfreezes again.
      setTimeout(() => (frozen = false), 1500);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("scroll", onScroll, { passive: true, capture: true });
    document.addEventListener("click", freeze, { capture: true });
    window.addEventListener("popstate", freeze, { capture: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("scroll", onScroll, { capture: true });
      document.removeEventListener("click", freeze, { capture: true });
      window.removeEventListener("popstate", freeze, { capture: true });
    };
  }, [url]);

  useEffect(() => {
    const w = window as unknown as { __ggBack?: boolean };
    if (!w.__ggBack) return;
    w.__ggBack = false;
    const s = read()[url];
    if (!s) return;
    // The page streams in: retry until it is tall enough, for up to 2 seconds.
    const until = Date.now() + 2000;
    let t: ReturnType<typeof setTimeout>;
    const tryRestore = () => {
      const fits = document.documentElement.scrollHeight - window.innerHeight >= s.y - 4;
      if (fits) window.scrollTo({ top: s.y, behavior: "instant" });
      let boxesDone = true;
      for (const [id, top] of Object.entries(s.boxes ?? {})) {
        const el = document.querySelector<HTMLElement>(`[data-scroll-memory="${id}"]`);
        if (el && el.scrollHeight - el.clientHeight >= top - 4) el.scrollTop = top;
        else boxesDone = false;
      }
      if ((!fits || !boxesDone) && Date.now() < until) t = setTimeout(tryRestore, 60);
    };
    tryRestore();
    return () => clearTimeout(t);
  }, [url]);

  useEffect(() => {
    const onPop = () => ((window as unknown as { __ggBack?: boolean }).__ggBack = true);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  return null;
}

export function ScrollMemory() {
  return (
    <Suspense fallback={null}>
      <Inner />
    </Suspense>
  );
}
