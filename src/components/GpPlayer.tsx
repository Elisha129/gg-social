"use client";

import Image, { getImageProps } from "next/image";
import { useEffect, useRef, useState } from "react";
import { unoptimized } from "@/lib/img";

/**
 * One GP slide's media: plays while on screen, tap to pause, thin Cyan progress line.
 * Loading: every clip starts with preload="metadata" + poster (first frame fast, little data).
 * When a slide comes within one screen of the viewport it switches to preload="auto",
 * so the next GP is already buffered by the time the player snaps to it.
 * Progress is written to a CSS variable on a ref: no React re-render per timeupdate tick.
 */
export function GpPlayer({ src, poster, label, first = false }: { src: string | null; poster: string | null; label: string; first?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [paused, setPaused] = useState(false);
  const posterSrc = poster ? optimizedPoster(poster) : undefined;

  useEffect(() => {
    const v = ref.current;
    const el = box.current;
    if (!v || !el) return;
    const play = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) v.play().catch(() => {});
        else v.pause();
      },
      { threshold: 0.6 },
    );
    // Look-ahead: one viewport below (the next GP in the snap list) starts buffering.
    const ahead = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && v.preload !== "auto") {
          v.preload = "auto";
          ahead.disconnect();
        }
      },
      { rootMargin: "100% 0px 100% 0px" },
    );
    play.observe(el);
    ahead.observe(el);
    return () => {
      if (pending.current) clearTimeout(pending.current);
      play.disconnect();
      ahead.disconnect();
    };
  }, []);

  return (
    <div ref={box} className="absolute inset-0">
      {src ? (
        <video
          ref={ref}
          src={src}
          poster={posterSrc}
          preload={first ? "auto" : "metadata"}
          muted
          loop
          playsInline
          aria-label={label}
          className="size-full object-cover"
          onTimeUpdate={(e) => {
            const v = e.currentTarget;
            bar.current?.style.setProperty("--p", String(v.duration ? v.currentTime / v.duration : 0));
          }}
          onClick={() => {
            // Single tap = pause/play, but wait out the double-tap window: a double-tap is a gg, not two toggles.
            if (pending.current) {
              clearTimeout(pending.current);
              pending.current = null;
              return;
            }
            pending.current = setTimeout(() => {
              pending.current = null;
              const v = ref.current;
              if (!v) return;
              if (v.paused) v.play().catch(() => {});
              else v.pause();
              setPaused(v.paused);
            }, 260);
          }}
        />
      ) : poster ? (
        <Image src={poster} alt={label} fill sizes={STAGE_SIZES} loading={first ? "eager" : "lazy"} unoptimized={unoptimized(poster)} className="object-cover" />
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
        <div ref={bar} className="gp-progress h-full bg-cyan" />
      </div>
    </div>
  );
}

/** A 9:16 stage is at most ~480 px wide on desktop and the full width on phones. */
const STAGE_SIZES = "(min-width: 640px) 480px, 100vw";

function optimizedPoster(src: string) {
  if (unoptimized(src)) return src;
  // <video poster> takes one URL. A 384 px box at 2x gives an ~828 px wide frame: sharp, small.
  return getImageProps({ src, alt: "", width: 384, height: 683 }).props.src;
}

