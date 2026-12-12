"use client";

import { useLayoutEffect, useRef, useState } from "react";

/**
 * Long posts fold to `lines` lines with "Read more", so one wall of text doesn't push
 * everything else off the screen. Short posts render exactly as before.
 */
export function ClampText({ children, lines = 5, className = "" }: { children: string; lines?: number; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(false);
  const [overflows, setOverflows] = useState(false);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || open) return;
    const check = () => setOverflows(el.scrollHeight > el.clientHeight + 2);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [open, children]);

  return (
    <>
      <p ref={ref} className={className} dir="auto" style={open ? undefined : { display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: lines, overflow: "hidden" }}>
        {children}
      </p>
      {(overflows || open) && (
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="mt-1 font-display text-xs font-black tracking-[0.1em] text-cyan uppercase hover:text-frost">
          {open ? "Show less" : "Read more"}
        </button>
      )}
    </>
  );
}
