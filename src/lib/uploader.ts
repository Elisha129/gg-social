"use client";

import { EXT, MEDIA_BUCKET, type CreateKind, type MediaType } from "@/lib/media";
import { createClient } from "@/lib/supabase/client";
import { toast } from "@/lib/toast";
import { createContent } from "@/app/create/actions";

/**
 * Background upload: a GP or story keeps uploading while the player keeps browsing.
 * The job lives in this module (above every page), the dock "+" shows its progress, and a
 * toast says when it is live (with View) or failed (with Try again: the file is still here).
 */
export type UploadJob = {
  kind: CreateKind;
  body: string;
  gameId: number | null;
  file: File;
  type: MediaType;
  duration: number | null;
  /** Cover frame for videos, already grabbed. */
  cover: Blob | null;
  userId: string;
};

export type UploadState = { stage: "idle" } | { stage: "uploading" | "posting"; kind: CreateKind; progress: number } | { stage: "failed"; kind: CreateKind };

let state: UploadState = { stage: "idle" };
const subs = new Set<(s: UploadState) => void>();
const set = (s: UploadState) => {
  state = s;
  subs.forEach((f) => f(s));
};

export function uploadState() {
  return state;
}
export function subscribeUpload(f: (s: UploadState) => void) {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
}

const NOUN: Record<CreateKind, string> = { post: "post", gp: "GP", story: "story" };

/** Leaving the site mid-upload would lose it: the browser asks first. */
function guard(e: BeforeUnloadEvent) {
  e.preventDefault();
}

/** Client navigation from outside React (handled by the Toaster, which has the router). */
export function navigate(href: string) {
  window.dispatchEvent(new CustomEvent<string>("gg:navigate", { detail: href }));
}

export function busy() {
  return state.stage === "uploading" || state.stage === "posting";
}

export async function startUpload(job: UploadJob, onLive?: (href: string) => void) {
  if (busy()) {
    toast({ text: "One upload at a time. The current one is still going.", tone: "error" });
    return;
  }
  window.addEventListener("beforeunload", guard);
  const supabase = createClient();
  const uploaded: string[] = [];
  // No byte progress from storage uploads: show a gentle ramp that never claims 100% early.
  let progress = 0.05;
  set({ stage: "uploading", kind: job.kind, progress });
  const ramp = setInterval(() => {
    progress = Math.min(0.9, progress + (0.9 - progress) * 0.08);
    if (state.stage === "uploading") set({ stage: "uploading", kind: job.kind, progress });
  }, 400);
  try {
    const id = crypto.randomUUID();
    const base = `${job.userId}/${job.kind}/${id}`;
    const mediaPath = `${base}.${EXT[job.file.type]}`;
    const up = await supabase.storage.from(MEDIA_BUCKET).upload(mediaPath, job.file, { contentType: job.file.type, cacheControl: "31536000", upsert: false });
    if (up.error) throw new Error("upload");
    uploaded.push(mediaPath);
    let thumbPath: string | null = null;
    if (job.cover) {
      const tp = `${base}-thumb.jpg`;
      const t = await supabase.storage.from(MEDIA_BUCKET).upload(tp, job.cover, { contentType: "image/jpeg", cacheControl: "31536000", upsert: false });
      if (!t.error) {
        thumbPath = tp;
        uploaded.push(tp);
      }
    }
    clearInterval(ramp);
    set({ stage: "posting", kind: job.kind, progress: 0.95 });
    const res = await createContent({ kind: job.kind, body: job.body, gameId: job.gameId, mediaPath, mediaType: job.type, thumbPath, durationS: job.duration });
    if (!res.ok) {
      set({ stage: "failed", kind: job.kind });
      toast({ text: res.error, tone: "error", duration: 8000 });
      return;
    }
    set({ stage: "idle" });
    onLive?.(res.href);
    // Whatever page the player is on now picks up the new content.
    window.dispatchEvent(new Event("gg:refresh"));
    toast({ text: `Your ${NOUN[job.kind]} is live`, action: { label: "View", run: () => navigate(res.href) }, duration: 6000 });
  } catch {
    clearInterval(ramp);
    if (uploaded.length) await supabase.storage.from(MEDIA_BUCKET).remove(uploaded).catch(() => {});
    set({ stage: "failed", kind: job.kind });
    toast({
      text: `Your ${NOUN[job.kind]} didn't upload. Check your connection.`,
      tone: "error",
      duration: 10000,
      action: { label: "Try again", run: () => void startUpload(job, onLive) },
    });
  } finally {
    clearInterval(ramp);
    window.removeEventListener("beforeunload", guard);
  }
}
