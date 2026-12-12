"use client";

import Image, { getImageProps } from "next/image";
import { useEffect, useRef, useState } from "react";
import { unoptimized } from "@/lib/img";

/** Sound choice, remembered across GP's and visits. Clips still start muted until the player opts in. */
const SOUND_KEY = "gg:gpSound";
const SOUND_EVENT = "gg:gpSound";
function soundOn() {
  try {
    return localStorage.getItem(SOUND_KEY) === "on";
  } catch {
    return false;
  }
}
/** Data saver on (OS setting or a 2G connection): no look-ahead buffering. */
function saveData() {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return Boolean(c?.saveData) || /(^|-)2g$/.test(c?.effectiveType ?? "");
}
const timeKey = (src: string) => `gg:gpTime:${src}`;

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
  const [sound, setSound] = useState(false);
  const lastSaved = useRef(0);
  const posterSrc = poster ? optimizedPoster(poster) : undefined;

  useEffect(() => {
    const v = ref.current;
    const el = box.current;
    if (!v || !el) return;
    const applySound = () => {
      const on = soundOn();
      setSound(on);
      v.muted = !on;
    };
    applySound();
    window.addEventListener(SOUND_EVENT, applySound);
    const play = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting)
          v.play().catch(() => {
            // Browser blocked sound before any tap: play muted instead of not at all.
            v.muted = true;
            setSound(false);
            v.play().catch(() => {});
          });
        else v.pause();
      },
      { threshold: 0.6 },
    );
    // Look-ahead: one viewport below (the next GP in the snap list) starts buffering.
    const ahead = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && v.preload !== "auto" && !saveData()) {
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
      window.removeEventListener(SOUND_EVENT, applySound);
    };
  }, []);

  const toggleSound = () => {
    const on = !sound;
    try {
      localStorage.setItem(SOUND_KEY, on ? "on" : "off");
    } catch {}
    window.dispatchEvent(new Event(SOUND_EVENT));
  };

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
          onLoadedMetadata={(e) => {
            // Resume where the player left this clip (this browser session).
            const v = e.currentTarget;
            try {
              const t = Number(sessionStorage.getItem(timeKey(src)));
              if (t > 1 && v.duration && t < v.duration - 1) v.currentTime = t;
            } catch {}
          }}
          onTimeUpdate={(e) => {
            const v = e.currentTarget;
            bar.current?.style.setProperty("--p", String(v.duration ? v.currentTime / v.duration : 0));
            if (Math.abs(v.currentTime - lastSaved.current) >= 1) {
              lastSaved.current = v.currentTime;
              try {
                sessionStorage.setItem(timeKey(src), v.currentTime.toFixed(1));
              } catch {}
            }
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
      {src && (
        <button
          type="button"
          onClick={toggleSound}
          aria-pressed={sound}
          aria-label={sound ? "Mute GP's" : "Turn sound on for GP's"}
          className="press absolute top-16 left-3 z-10 grid size-10 place-items-center rounded-full bg-void/50 text-frost ring-1 ring-frost/15 backdrop-blur-md hover:bg-void/70 sm:top-4"
        >
          <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
            <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />
            {sound ? (
              <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            ) : (
              <path d="M16 9l5 6M21 9l-5 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            )}
          </svg>
        </button>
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

