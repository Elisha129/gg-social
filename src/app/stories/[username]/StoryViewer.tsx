"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { deleteStory, markStorySeen } from "@/app/create/actions";
import { Avatar } from "@/components/Avatar";
import { ReportButton } from "@/components/ReportButton";
import { StoryReply } from "./StoryReply";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { ago, compact } from "@/lib/format";
import { STORY_IMAGE_MS } from "@/lib/media";
import type { Story } from "@/lib/stories";
import type { ProfileLite } from "@/lib/types";

const HOLD_MS = 180;

/**
 * Full-screen story viewer: segmented progress bars, tap right / left for next / previous,
 * hold to pause, auto-advance (images 5 s, videos their own length), Esc or X to close.
 */
export function StoryViewer({
  author,
  stories,
  isMine,
  nextHref,
  prevHref,
}: {
  author: ProfileLite;
  stories: Story[];
  isMine: boolean;
  nextHref: string | null;
  prevHref: string | null;
}) {
  const router = useRouter();
  const [idx, setIdx] = useState(() => Math.max(0, stories.findIndex((s) => !s.seen)));
  const [progress, setProgress] = useState(0);
  const [held, setHeld] = useState(false);
  const [muted, setMuted] = useState(true);
  const [confirming, setConfirming] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [replying, setReplying] = useState(false);
  const [deleting, startDelete] = useTransition();
  const videoRef = useRef<HTMLVideoElement>(null);
  const holdTimer = useRef<number | null>(null);
  const wasHold = useRef(false);
  const marked = useRef(new Set<number>());
  const elapsed = useRef(0);

  const at = Math.min(idx, stories.length - 1);
  const story = stories[at];
  const paused = held || confirming || reporting || replying;

  const close = useCallback(() => router.push("/feed"), [router]);

  const go = useCallback(
    (dir: 1 | -1) => {
      elapsed.current = 0;
      setProgress(0);
      setConfirming(false);
      if (dir === 1) {
        if (at + 1 < stories.length) setIdx(at + 1);
        else if (nextHref) router.replace(nextHref);
        else close();
      } else {
        if (at > 0) setIdx(at - 1);
        else if (prevHref) router.replace(prevHref);
        else if (videoRef.current) videoRef.current.currentTime = 0;
      }
    },
    [at, stories.length, nextHref, prevHref, router, close],
  );

  // Seen state: one view per story, never for your own.
  useEffect(() => {
    if (!story || isMine || story.seen || marked.current.has(story.id)) return;
    marked.current.add(story.id);
    markStorySeen(story.id).catch(() => {});
  }, [story, isMine]);

  // Image timer: elapsed time lives in a ref so pausing keeps the position.
  useEffect(() => {
    if (!story || story.media_type !== "image" || paused) return;
    let raf = 0;
    let last = performance.now();
    const tick = (t: number) => {
      elapsed.current += t - last;
      last = t;
      if (elapsed.current >= STORY_IMAGE_MS) {
        go(1);
        return;
      }
      setProgress(elapsed.current / STORY_IMAGE_MS);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [story, paused, go]);

  // Video play / pause follows the hold state.
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (paused) v.pause();
    else v.play().catch(() => {});
  }, [paused, at]);

  // Keyboard and page scroll lock.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (reporting) return; // the report dialog handles its own keys
      if (replying) {
        if (e.key === "Escape") (document.activeElement as HTMLElement | null)?.blur();
        return; // typing a reply
      }
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key === " ") {
        e.preventDefault();
        setHeld((h) => !h);
      }
    };
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [go, close, reporting, replying]);

  // Preload the next image.
  useEffect(() => {
    const n = stories[at + 1];
    if (n?.media_type === "image") new Image().src = n.media_url;
  }, [at, stories]);

  const onPointerDown = () => {
    wasHold.current = false;
    holdTimer.current = window.setTimeout(() => {
      wasHold.current = true;
      setHeld(true);
    }, HOLD_MS);
  };
  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (holdTimer.current) window.clearTimeout(holdTimer.current);
    if (wasHold.current) {
      setHeld(false);
      return;
    }
    const r = e.currentTarget.getBoundingClientRect();
    go(e.clientX - r.left < r.width / 3 ? -1 : 1);
  };
  const onPointerCancel = () => {
    if (holdTimer.current) window.clearTimeout(holdTimer.current);
    setHeld(false);
  };

  const remove = () =>
    startDelete(async () => {
      await deleteStory(story.id);
      if (stories.length <= 1) close();
      else {
        setIdx(Math.max(0, at - (at === stories.length - 1 ? 1 : 0)));
        elapsed.current = 0;
        setProgress(0);
        setConfirming(false);
        router.refresh();
      }
    });

  if (!story) return null;

  return (
    <div data-fullscreen className="fixed inset-0 z-50 flex justify-center bg-void" role="dialog" aria-modal="true" aria-label={`${author.display_name}'s story`}>
      {/* blurred backdrop on wide screens */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={story.thumbnail_url ?? (story.media_type === "image" ? story.media_url : "")}
        alt=""
        aria-hidden
        className={`absolute inset-0 hidden size-full scale-125 object-cover opacity-40 blur-3xl saturate-150 ${story.thumbnail_url || story.media_type === "image" ? "sm:block" : ""}`}
      />
      <div className="relative h-full w-full overflow-hidden bg-black sm:my-4 sm:h-[calc(100%-32px)] sm:w-auto sm:aspect-[9/16] sm:rounded-[28px] sm:shadow-[0_40px_120px_-20px_rgb(0_0_0/.9),0_0_0_1px_rgb(244_242_255/.12)]">
        {/* media */}
        <div
          className="absolute inset-0 touch-none select-none"
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
          onContextMenu={(e) => e.preventDefault()}
        >
          {story.media_type === "video" ? (
            <video
              key={story.id}
              ref={videoRef}
              src={story.media_url}
              poster={story.thumbnail_url ?? undefined}
              autoPlay
              muted={muted}
              playsInline
              className="size-full object-contain"
              onTimeUpdate={(e) => setProgress(e.currentTarget.currentTime / (e.currentTarget.duration || story.duration_s || 1))}
              onEnded={() => go(1)}
            />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={story.id} src={story.media_url} alt={story.body || `Story by ${author.display_name}`} draggable={false} className="size-full object-contain" />
          )}
        </div>

        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-void/80 to-transparent" />
        {story.body && <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-void/90 to-transparent" />}

        {/* progress bars */}
        <div className="absolute inset-x-3 z-10 flex gap-1" style={{ top: "calc(env(safe-area-inset-top) + 10px)" }}>
          {stories.map((s, i) => (
            <span key={s.id} className="h-[3px] flex-1 overflow-hidden rounded-full bg-frost/25">
              <span
                className="block h-full rounded-full bg-frost shadow-[0_0_8px_rgb(244_242_255/.6)]"
                style={{ width: `${i < at ? 100 : i === at ? progress * 100 : 0}%` }}
              />
            </span>
          ))}
        </div>

        {/* header */}
        <div className="absolute inset-x-3 z-10 flex items-center gap-2.5" style={{ top: "calc(env(safe-area-inset-top) + 24px)" }}>
          <Link href={`/u/${author.username}`} className="press flex min-w-0 items-center gap-2.5">
            <Avatar profile={author} size="sm" />
            <span className="truncate font-display text-[15px] font-extrabold text-frost [text-shadow:0_1px_3px_rgb(8_7_15/.9)]" dir="auto">
              {author.display_name}
            </span>
            {author.is_verified && <VerifiedBadge />}
          </Link>
          <span className="shrink-0 font-mono text-xs text-frost/70" suppressHydrationWarning>
            {ago(story.created_at)}
          </span>
          {paused && !confirming && <span className="font-mono text-[10px] tracking-[0.18em] text-cyan uppercase">Paused</span>}
          <span className="ms-auto flex items-center gap-1">
            {story.media_type === "video" && (
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                aria-label={muted ? "Sound on" : "Sound off"}
                className="press grid size-10 place-items-center rounded-full text-frost hover:bg-frost/10"
              >
                <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
                  <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />
                  {muted ? (
                    <path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" strokeWidth="2" />
                  ) : (
                    <path d="M16 8a5 5 0 010 8M18.5 5.5a8.5 8.5 0 010 13" fill="none" stroke="currentColor" strokeWidth="2" />
                  )}
                </svg>
              </button>
            )}
            {!isMine && (
              <span className="font-mono text-frost/80 [&_button]:text-frost/80">
                <ReportButton type="story" id={story.id} onOpenChange={setReporting} />
              </span>
            )}
            <button type="button" onClick={close} aria-label="Close" className="press grid size-10 place-items-center rounded-full text-frost hover:bg-frost/10">
              <svg viewBox="0 0 24 24" className="size-6" aria-hidden>
                <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.4" />
              </svg>
            </button>
          </span>
        </div>

        {/* caption */}
        {story.body && (
          <p
            className="pointer-events-none absolute inset-x-4 z-10 text-center text-[17px] leading-snug text-frost [text-shadow:0_1px_4px_rgb(8_7_15/.95)]"
            style={{ bottom: `calc(env(safe-area-inset-bottom) + ${76}px)` }}
            dir="auto"
          >
            {story.body}
          </p>
        )}

        {/* reply bar (other players' stories) */}
        {!isMine && (
          <div className="absolute inset-x-3 z-10" style={{ bottom: "calc(env(safe-area-inset-bottom) + 14px)" }}>
            <StoryReply storyId={story.id} to={author.display_name.split(" ")[0]} onFocusChange={setReplying} />
          </div>
        )}

        {/* owner bar */}
        {isMine && (
          <div className="absolute inset-x-3 z-10 flex items-center gap-3" style={{ bottom: "calc(env(safe-area-inset-bottom) + 14px)" }}>
            <span className="glass flex h-11 items-center gap-2 rounded-full px-4 font-mono text-xs text-frost">
              <svg viewBox="0 0 24 24" className="size-4 text-cyan" aria-hidden>
                <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" fill="none" stroke="currentColor" strokeWidth="2" />
                <circle cx="12" cy="12" r="3" fill="currentColor" />
              </svg>
              <span className="num">{compact(story.view_count)}</span> seen
            </span>
            <Link href="/create?type=story" className="btn-ghost min-h-11 px-4 text-xs">
              + Add
            </Link>
            {confirming ? (
              <span className="ms-auto flex items-center gap-2">
                <button type="button" onClick={() => setConfirming(false)} className="btn-ghost min-h-11 px-4 text-xs">
                  Keep
                </button>
                <button type="button" onClick={remove} disabled={deleting} className="btn min-h-11 bg-frost px-4 text-xs text-void">
                  {deleting ? "Deleting" : "Delete"}
                </button>
              </span>
            ) : (
              <button type="button" onClick={() => setConfirming(true)} className="ms-auto h-11 px-2 font-mono text-[11px] tracking-wider text-frost/70 uppercase hover:text-frost">
                Delete
              </button>
            )}
          </div>
        )}
      </div>

      {/* desktop arrows */}
      <button
        type="button"
        onClick={() => go(-1)}
        aria-label="Previous"
        className="press absolute top-1/2 left-6 hidden size-12 -translate-y-1/2 place-items-center rounded-full bg-frost/10 text-frost backdrop-blur-md hover:bg-frost/20 sm:grid"
      >
        <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
          <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.4" />
        </svg>
      </button>
      <button
        type="button"
        onClick={() => go(1)}
        aria-label="Next"
        className="press absolute top-1/2 right-6 hidden size-12 -translate-y-1/2 place-items-center rounded-full bg-frost/10 text-frost backdrop-blur-md hover:bg-frost/20 sm:grid"
      >
        <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
          <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.4" />
        </svg>
      </button>
    </div>
  );
}
