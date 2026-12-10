"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/Avatar";
import {
  ACCEPTS,
  EXT,
  IMAGE_TYPES,
  MAX_IMAGE_BYTES,
  MAX_VIDEO_BYTES,
  MEDIA_BUCKET,
  VIDEO_TYPES,
  clipTooLong,
  clock,
  mediaTypeOf,
  tooLongMessage,
  type CreateKind,
  type MediaType,
} from "@/lib/media";
import { createClient } from "@/lib/supabase/client";
import type { Game, ProfileLite } from "@/lib/types";
import { createContent } from "./actions";

const GENERAL = "general";

const MAX = 1000;

const KINDS: { key: CreateKind; title: string; hint: string }[] = [
  { key: "post", title: "Post", hint: "Text, optional image" },
  { key: "gp", title: "GP", hint: "Clip, 60 s max" },
  { key: "story", title: "Story", hint: "Gone in 24 h" },
];

const SUBMIT: Record<CreateKind, string> = { post: "Post", gp: "Share GP", story: "Share story" };

type Picked = { file: File; url: string; type: MediaType; duration: number | null };

/** Reads a video's length, also for WebM files that report Infinity at first. */
function readDuration(url: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const v = document.createElement("video");
    v.preload = "metadata";
    v.muted = true;
    const done = (d: number) => {
      v.removeAttribute("src");
      v.load();
      resolve(d);
    };
    v.onloadedmetadata = () => {
      if (Number.isFinite(v.duration)) return done(v.duration);
      v.ondurationchange = () => Number.isFinite(v.duration) && done(v.duration);
      v.currentTime = 1e7;
    };
    v.onerror = () => reject(new Error("unreadable"));
    setTimeout(() => reject(new Error("timeout")), 15000);
    v.src = url;
  });
}

/** Grabs one frame as a JPEG (max 720 px wide) for the thumbnail. */
function grabFrame(url: string, at: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    const v = document.createElement("video");
    v.muted = true;
    v.playsInline = true;
    v.preload = "auto";
    v.onloadeddata = () => {
      v.currentTime = Math.min(Math.max(0, at), Math.max(0, (v.duration || 1) - 0.05));
    };
    v.onseeked = () => {
      const scale = Math.min(1, 720 / (v.videoWidth || 720));
      const c = document.createElement("canvas");
      c.width = Math.round((v.videoWidth || 720) * scale);
      c.height = Math.round((v.videoHeight || 1280) * scale);
      const ctx = c.getContext("2d");
      if (!ctx) return resolve(null);
      ctx.drawImage(v, 0, 0, c.width, c.height);
      c.toBlob((b) => resolve(b), "image/jpeg", 0.82);
    };
    v.onerror = () => resolve(null);
    setTimeout(() => resolve(null), 15000);
    v.src = url;
  });
}

export function CreateForm({
  initialKind,
  userId,
  me,
  games,
}: {
  initialKind: CreateKind;
  userId: string;
  me: ProfileLite | null;
  games: Pick<Game, "id" | "name">[];
}) {
  const router = useRouter();
  const [kind, setKind] = useState<CreateKind>(initialKind);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [checking, setChecking] = useState(false);
  const [cover, setCover] = useState(1);
  const [body, setBody] = useState("");
  // "general" = not about one game (intros, news, hardware). Saved as no game.
  const [gameId, setGameId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const previewRef = useRef<HTMLVideoElement>(null);

  // Free the preview URL when the file changes or the page closes.
  useEffect(() => () => {
    if (picked) URL.revokeObjectURL(picked.url);
  }, [picked]);

  const accepts = ACCEPTS[kind];
  const acceptAttr = [...(accepts.includes("video") ? VIDEO_TYPES : []), ...(accepts.includes("image") ? IMAGE_TYPES : [])].join(",");
  const needsMedia = kind !== "post";
  const needsGame = kind === "gp" && games.length > 0;

  const switchKind = (k: CreateKind) => {
    setKind(k);
    setError(null);
    if (picked && !ACCEPTS[k].includes(picked.type)) setPicked(null);
    window.history.replaceState(null, "", `/create?type=${k}`);
  };

  const pick = async (file: File | undefined) => {
    setError(null);
    if (!file) return;
    const type = mediaTypeOf(file.type);
    if (!type || !accepts.includes(type)) {
      setError(
        kind === "gp"
          ? "GP's are videos: MP4, WebM or MOV."
          : kind === "post"
            ? "POST's take images: PNG, JPG, WebP or GIF. Clips go in a GP."
            : "Stories take a photo or a video (MP4, WebM, MOV, PNG, JPG, WebP, GIF).",
      );
      return;
    }
    const limit = type === "video" ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
    if (file.size > limit) {
      setError(`That file is ${(file.size / 1048576).toFixed(1)} MB. The limit is ${limit / 1048576} MB.`);
      return;
    }
    const url = URL.createObjectURL(file);
    let duration: number | null = null;
    if (type === "video") {
      setChecking(true);
      try {
        duration = await readDuration(url);
      } catch {
        setChecking(false);
        URL.revokeObjectURL(url);
        setError("We could not read that video. Try an MP4 file.");
        return;
      }
      setChecking(false);
      if (clipTooLong(duration)) {
        URL.revokeObjectURL(url);
        setError(tooLongMessage(kind, duration));
        return;
      }
      setCover(Math.min(1, duration / 2));
    }
    setPicked({ file, url, type, duration });
  };

  const clear = () => {
    setPicked(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError(null);
    const text = body.trim();
    if (kind === "post" && !text) return setError("Write something first.");
    if (needsMedia && !picked) return setError(kind === "gp" ? "Add a clip first." : "Add a photo or a video first.");
    if (needsGame && !gameId) return setError("Tag the game this GP is from, or pick General.");

    const supabase = createClient();
    const uploaded: string[] = [];
    try {
      let mediaPath: string | null = null;
      let thumbPath: string | null = null;
      if (picked) {
        setBusy("Uploading");
        const id = crypto.randomUUID();
        const base = `${userId}/${kind}/${id}`;
        mediaPath = `${base}.${EXT[picked.file.type]}`;
        const up = await supabase.storage
          .from(MEDIA_BUCKET)
          .upload(mediaPath, picked.file, { contentType: picked.file.type, cacheControl: "31536000", upsert: false });
        if (up.error) throw new Error("upload");
        uploaded.push(mediaPath);

        if (picked.type === "video") {
          const frame = await grabFrame(picked.url, cover);
          if (frame) {
            const tp = `${base}-thumb.jpg`;
            const t = await supabase.storage.from(MEDIA_BUCKET).upload(tp, frame, { contentType: "image/jpeg", cacheControl: "31536000", upsert: false });
            if (!t.error) {
              thumbPath = tp;
              uploaded.push(tp);
            }
          }
        }
      }

      setBusy("Posting");
      const res = await createContent({
        kind,
        body: text,
        gameId: gameId && gameId !== GENERAL ? Number(gameId) : null,
        mediaPath,
        mediaType: picked?.type ?? null,
        thumbPath,
        durationS: picked?.duration ?? null,
      });
      if (!res.ok) {
        setError(res.error);
        setBusy(null);
        return;
      }
      setBusy("Done");
      router.push(res.href);
    } catch {
      if (uploaded.length) await supabase.storage.from(MEDIA_BUCKET).remove(uploaded).catch(() => {});
      setError("Upload failed. Check your connection and try again.");
      setBusy(null);
    }
  };

  const left = MAX - body.length;
  const vertical = kind !== "post";

  return (
    <form onSubmit={submit} className="space-y-5" aria-busy={Boolean(busy)}>
      {/* kind picker */}
      <div role="tablist" aria-label="What are you making" className="grid grid-cols-3 gap-2">
        {KINDS.map((k, i) => (
          <button
            key={k.key}
            type="button"
            role="tab"
            aria-selected={kind === k.key}
            onClick={() => switchKind(k.key)}
            disabled={Boolean(busy)}
            data-spot
            className={`glass press rounded-[20px] px-4 py-3.5 text-left transition-shadow ${kind === k.key ? "ring-1 ring-cyan/60 shadow-[0_0_30px_-8px_rgb(25_230_255/.6)]" : "opacity-75 hover:opacity-100"}`}
          >
            <span className="font-mono text-[10px] text-muted">0{i + 1}</span>
            <span className={`type-title block text-3xl sm:text-4xl ${kind === k.key ? "text-holo" : ""}`}>{k.title}</span>
            <span className="block truncate text-xs text-muted">{k.hint}</span>
          </button>
        ))}
      </div>

      <div data-spot className="glass space-y-4 rounded-[24px] p-4 sm:p-5">
        {/* media */}
        {picked ? (
          <div className={`relative mx-auto overflow-hidden rounded-[18px] bg-black ${vertical ? "aspect-[9/16] max-h-[70vh] w-auto" : "w-full"}`} style={vertical ? { maxWidth: "min(100%, 360px)" } : undefined}>
            {picked.type === "video" ? (
              <video ref={previewRef} src={picked.url} muted loop playsInline autoPlay controls className="size-full object-contain" aria-label="Preview" />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={picked.url} alt="Preview" className={`w-full object-contain ${vertical ? "size-full" : "max-h-[60vh]"}`} />
            )}
            {picked.duration != null && (
              <span className="absolute top-3 left-3 rounded-full bg-void/70 px-2.5 py-1 font-mono text-[11px] text-cyan backdrop-blur-md">
                {clock(picked.duration)} / {clock(60)}
              </span>
            )}
            <button
              type="button"
              onClick={clear}
              disabled={Boolean(busy)}
              aria-label="Remove file"
              className="press absolute top-3 right-3 grid size-9 place-items-center rounded-full bg-void/70 text-frost backdrop-blur-md hover:bg-void"
            >
              <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
                <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.4" />
              </svg>
            </button>
          </div>
        ) : (
          (needsMedia || kind === "post") && (
            <label
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                pick(e.dataTransfer.files?.[0]);
              }}
              className={`press flex cursor-pointer items-center justify-center gap-2 rounded-[18px] border border-dashed px-6 text-center transition-colors ${
                dragging ? "border-cyan bg-cyan/5" : "border-line-hi hover:border-frost/40 hover:bg-frost/[.03]"
              } ${kind === "post" ? "flex-row flex-wrap gap-x-3 py-3 sm:flex-col sm:py-6" : "flex-col py-14"}`}
            >
              <span className={`grid place-items-center rounded-full bg-frost/10 text-frost ${kind === "post" ? "size-9 sm:size-12" : "size-12"}`}>
                {kind === "gp" ? (
                  <svg viewBox="0 0 24 24" className="size-6" aria-hidden>
                    <path d="M8 5v14l11-7z" fill="currentColor" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" className="size-6" aria-hidden>
                    <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.4" />
                  </svg>
                )}
              </span>
              <span className="font-display text-sm font-black tracking-[0.1em] uppercase">
                {checking ? "Checking clip" : kind === "gp" ? "Choose a clip" : kind === "story" ? "Photo or video" : "Add an image (optional)"}
              </span>
              <span className={`font-mono text-[11px] text-muted ${kind === "post" ? "hidden sm:inline" : ""}`}>
                {kind === "gp" ? "MP4, WebM or MOV · up to 60 s · 50 MB" : kind === "story" ? "Image 10 MB · video up to 60 s, 50 MB" : "PNG, JPG, WebP or GIF · 10 MB"}
              </span>
              <input ref={inputRef} type="file" accept={acceptAttr} className="sr-only" onChange={(e) => pick(e.target.files?.[0])} disabled={Boolean(busy) || checking} />
            </label>
          )
        )}

        {picked?.type === "video" && picked.duration != null && (
          <div className="space-y-1.5">
            <label htmlFor="cover" className="eyebrow flex justify-between">
              <span>Cover frame</span>
              <span className="num text-cyan">{clock(cover)}</span>
            </label>
            <input
              id="cover"
              type="range"
              min={0}
              max={Math.max(0.1, picked.duration - 0.1)}
              step={0.1}
              value={cover}
              disabled={Boolean(busy)}
              onChange={(e) => {
                const t = Number(e.target.value);
                setCover(t);
                const v = previewRef.current;
                if (v) {
                  v.pause();
                  v.currentTime = t;
                }
              }}
              className="w-full accent-[#19e6ff]"
            />
          </div>
        )}

        {/* caption */}
        <div className="flex gap-3">
          <Avatar profile={me} size="sm" />
          <div className="min-w-0 flex-1">
            <label htmlFor="create-body" className="sr-only">
              {kind === "post" ? "Post text" : "Caption"}
            </label>
            <textarea
              id="create-body"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              maxLength={MAX}
              rows={kind === "post" ? 3 : 2}
              dir="auto"
              required={kind === "post"}
              disabled={Boolean(busy)}
              placeholder={kind === "post" ? "What did you play today?" : kind === "gp" ? "Say what happened (optional)" : "Add a caption (optional)"}
              className="w-full resize-none bg-transparent pt-1.5 text-lg text-frost placeholder:text-muted/70 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 border-t border-frost/10 pt-4">
          {kind !== "story" && (
            <>
              <label className="sr-only" htmlFor="create-game">
                Game
              </label>
              <select
                id="create-game"
                value={gameId}
                onChange={(e) => setGameId(e.target.value)}
                required={needsGame}
                disabled={Boolean(busy)}
                className="h-10 max-w-full rounded-full bg-void/50 px-3 font-mono text-xs font-bold tracking-wider text-cyan uppercase ring-1 ring-cyan/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan"
              >
                <option value="">{needsGame ? "Tag the game *" : "+ Tag a game"}</option>
                <option value={GENERAL}>General · no specific game</option>
                {games.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </>
          )}
          <span className={`num ms-auto text-xs ${left < 50 ? "text-cyan" : "text-muted"}`} aria-live="polite">
            {left < 200 ? left : ""}
          </span>
          <button type="submit" disabled={Boolean(busy) || checking} className="btn-primary min-h-11 px-7">
            {busy ? `${busy}…` : SUBMIT[kind]}
          </button>
        </div>

        {error && (
          <p role="alert" className="rounded-2xl bg-pink/10 px-4 py-3 text-sm text-frost ring-1 ring-pink/40">
            {error}
          </p>
        )}
        {kind === "story" && !error && <p className="font-mono text-[11px] text-muted">Players who scout you see it in their stories row. It disappears after 24 hours.</p>}
      </div>
    </form>
  );
}
