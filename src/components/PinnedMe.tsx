"use client";

import { useEffect, useState } from "react";

/**
 * Sticky "You" bar on long lists (Ranks). It hides while the player's real row (`targetId`) is on
 * screen, so it never sits on top of, or duplicates, the row it points to.
 */
export function PinnedMe({ targetId, children }: { targetId: string; children: React.ReactNode }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = document.getElementById(targetId);
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: "0px 0px -120px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [targetId]);
  return (
    <div
      className={`sticky z-10 mt-4 transition-[opacity,translate] duration-200 ${visible ? "pointer-events-none translate-y-2 opacity-0" : ""}`}
      style={{ bottom: "calc(env(safe-area-inset-bottom) + 96px)" }}
      aria-hidden={visible || undefined}
    >
      {children}
    </div>
  );
}
