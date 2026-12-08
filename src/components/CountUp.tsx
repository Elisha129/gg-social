"use client";

import { useEffect, useRef, useState } from "react";

/** Counts up to a number once it scrolls into view (900ms, expo-out). Static under reduced motion. */
export function CountUp({ value, className = "", decimals = 0 }: { value: number; className?: string; decimals?: number }) {
  const [shown, setShown] = useState(value);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const tick = (t: number) => {
        const p = Math.min(1, (t - t0) / 900);
        setShown(value * (1 - Math.pow(2, -10 * p)));
        if (p < 1) raf = requestAnimationFrame(tick);
        else setShown(value);
      };
      setShown(0);
      raf = requestAnimationFrame(tick);
    });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [value]);
  return (
    <span ref={ref} className={className}>
      {shown.toFixed(decimals)}
    </span>
  );
}
