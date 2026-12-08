/**
 * Upload rules for the create flow (POST image, GP, story). Shared by the browser
 * (instant feedback) and the server actions (the real check). The database
 * enforces the same limits again (see supabase/migrations/0002 and 0005).
 */

export const MEDIA_BUCKET = "media";

/** GP's and story videos: 60 seconds max. A small tolerance absorbs container rounding. */
export const MAX_CLIP_SECONDS = 60;
export const CLIP_TOLERANCE_S = 0.5;

/** The bucket allows 50 MB (Supabase free plan). Images are kept smaller. */
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

/** How long an image story stays on screen in the viewer. */
export const STORY_IMAGE_MS = 5000;

export const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"] as const;
export const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"] as const;

export const EXT: Record<string, string> = {
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};

export type CreateKind = "post" | "gp" | "story";
export type MediaType = "image" | "video";

/** What each kind accepts. */
export const ACCEPTS: Record<CreateKind, MediaType[]> = {
  post: ["image"],
  gp: ["video"],
  story: ["image", "video"],
};

export function mediaTypeOf(mime: string): MediaType | null {
  if ((VIDEO_TYPES as readonly string[]).includes(mime)) return "video";
  if ((IMAGE_TYPES as readonly string[]).includes(mime)) return "image";
  return null;
}

/** 72.4 -> "1:12" */
export function clock(seconds: number) {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function clipTooLong(seconds: number) {
  return seconds > MAX_CLIP_SECONDS + CLIP_TOLERANCE_S;
}

export function tooLongMessage(kind: CreateKind, seconds: number) {
  const what = kind === "gp" ? "GP's" : "Story videos";
  return `This clip is ${clock(seconds)}. ${what} can be ${MAX_CLIP_SECONDS} seconds max. Trim it and try again.`;
}

/**
 * Storage path rule: <player id>/<kind>/<uuid>.<ext>, thumbnails <uuid>-thumb.jpg.
 * The first folder must be the player's id (the bucket policy checks it too).
 */
export function isOwnMediaPath(path: string, userId: string, kind: CreateKind) {
  const re = new RegExp(
    `^${userId}/${kind}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(-thumb)?\\.(mp4|webm|mov|png|jpg|webp|gif)$`,
  );
  return re.test(path);
}

/** Public URL -> object path inside the media bucket, or null when it is not ours. */
export function pathFromPublicUrl(url: string | null) {
  if (!url) return null;
  const marker = `/storage/v1/object/public/${MEDIA_BUCKET}/`;
  const i = url.indexOf(marker);
  return i === -1 ? null : decodeURIComponent(url.slice(i + marker.length));
}
