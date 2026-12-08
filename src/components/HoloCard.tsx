"use client";

import { useEffect, useRef } from "react";

/**
 * Holographic player card: pointer tilt with a spring, a foil sheet whose hue
 * travels with the light, and a specular glare. Structure adapted from
 * Motiq's Holo Card (21st.dev/@rmahammad/components/holo-card, MIT), restyled for GG.
 */
export function HoloCard({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const card = useRef<HTMLDivElement>(null);
  const st = useRef({ rx: 0, ry: 0, vx: 0, vy: 0, tx: 0, ty: 0, px: 0.5, py: 0.5, hover: false });

  useEffect(() => {
    const el = card.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    let last = 0;
    let t = 0;
    const frame = (now: number) => {
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
      last = now;
      t += dt;
      const s = st.current;
      if (!s.hover) {
        s.ty = Math.sin(t * 0.6) * 5;
        s.tx = Math.cos(t * 0.45) * 3;
        s.px += (0.5 + Math.sin(t * 0.6) * 0.2 - s.px) * dt * 2;
        s.py += (0.4 - s.py) * dt * 2;
      }
      // underdamped spring: k=120, d=11
      s.vx += (120 * (s.tx - s.rx) - 11 * s.vx) * dt;
      s.vy += (120 * (s.ty - s.ry) - 11 * s.vy) * dt;
      s.rx += s.vx * dt;
      s.ry += s.vy * dt;
      el.style.transform = `rotateX(${s.rx.toFixed(2)}deg) rotateY(${s.ry.toFixed(2)}deg)`;
      el.style.setProperty("--px", s.px.toFixed(3));
      el.style.setProperty("--py", s.py.toFixed(3));
      el.style.setProperty("--hue", (s.ry * 6 + (s.px - 0.5) * 80).toFixed(1));
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  const move = (e: React.PointerEvent) => {
    const el = card.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    const py = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    Object.assign(st.current, { px, py, hover: true, ty: (px - 0.5) * 30, tx: -(py - 0.5) * 22 });
  };

  return (
    <div className={`relative [perspective:1100px] ${className}`} onPointerMove={move} onPointerLeave={() => (st.current.hover = false)}>
      <div aria-hidden className="absolute inset-x-[10%] -bottom-6 h-10 rounded-[50%] bg-pink/30 blur-2xl" />
      <div
        ref={card}
        className="relative overflow-hidden rounded-[22px] will-change-transform [transform-style:preserve-3d]"
        style={{
          background: "linear-gradient(150deg, #2a1f52 0%, #140f28 45%, #1d1540 100%)",
          boxShadow: "inset 0 0 0 1px rgb(244 242 255 / .16), inset 0 1px 0 rgb(244 242 255 / .25), 0 30px 60px -20px rgb(8 7 15 / .9)",
        }}
      >
        {/* foil */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-45 mix-blend-color-dodge"
          style={{
            background:
              "repeating-linear-gradient(115deg, rgb(255 255 255 / .07) 0 1px, transparent 1px 5px), conic-gradient(from 210deg at calc(var(--px,.5)*100%) calc(var(--py,.5)*100%), #ff2e88, #b07bff 90deg, #19e6ff 160deg, #ffd1e6 230deg, #8b3dff 300deg, #ff2e88)",
            filter: "hue-rotate(calc(var(--hue,0)*1deg)) saturate(1.3)",
          }}
        />
        <div className="relative" style={{ transform: "translateZ(30px)" }}>
          {children}
        </div>
        {/* glare */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 mix-blend-screen"
          style={{ background: "radial-gradient(260px circle at calc(var(--px,.5)*100%) calc(var(--py,.5)*100%), rgb(255 255 255 / .32), transparent 65%)" }}
        />
      </div>
    </div>
  );
}
