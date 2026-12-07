"use client";

import { useEffect, useRef, useState } from "react";

/** One GP slide's media: plays while on screen, tap to pause, thin Cyan progress line. */
export function GpPlayer({ src, poster, label }: { src: string | null; poster: string | null; label: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const v = ref.current;
    const el = box.current;
    if (!v || !el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) v.play().catch(() => {});
        else v.pause();
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={box} className="absolute inset-0">
      {src ? (
        <video
          ref={ref}
          src={src}
          poster={poster ?? undefined}
          muted
          loop
          playsInline
          aria-label={label}
          className="size-full object-cover"
          onTimeUpdate={(e) => setProgress(e.currentTarget.currentTime / (e.currentTarget.duration || 1))}
          onClick={() => {
            const v = ref.current!;
            if (v.paused) v.play().catch(() => {});
            else v.pause();
            setPaused(v.paused);
          }}
        />
      ) : poster ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={poster} alt={label} className="size-full object-cover" />
      ) : (
        <div className="grid size-full place-items-center bg-surface">
          <span className="font-pixel text-muted">NO SIGNAL</span>
        </div>
      )}
      {paused && (
        <span aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center">
          <span className="grid size-16 place-items-center rounded-full bg-void/60">
            <svg viewBox="0 0 24 24" className="size-7 text-frost">
              <path d="M8 5v14l11-7z" fill="currentColor" />
            </svg>
          </span>
        </span>
      )}
      <div aria-hidden className="absolute inset-x-0 bottom-0 h-[2px] bg-frost/15">
        <div className="h-full bg-cyan" style={{ width: `${progress * 100}%` }} />
      </div>
    </div>
  );
}
