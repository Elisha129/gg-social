"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  ACCEPTS,
  MAX_IMAGE_BYTES,
  MAX_VIDEO_BYTES,
  MEDIA_BUCKET,
  clipTooLong,
  isOwnMediaPath,
  pathFromPublicUrl,
  tooLongMessage,
  type CreateKind,
  type MediaType,
} from "@/lib/media";
import { createClient, getUserId } from "@/lib/supabase/server";

export type CreateInput = {
  kind: CreateKind;
  body: string;
  gameId: number | null;
  /** Object path in the media bucket, already uploaded by the browser. */
  mediaPath: string | null;
  mediaType: MediaType | null;
  thumbPath: string | null;
  durationS: number | null;
};

export type CreateResult = { ok: true; href: string } | { ok: false; error: string };

const KINDS: CreateKind[] = ["post", "gp", "story"];

async function requireUser() {
  const id = await getUserId();
  if (!id) redirect("/login?next=/create");
  return id;
}

/** Creates a POST (optional image), a GP (video up to 60 s) or a story (24 h). */
export async function createContent(input: CreateInput): Promise<CreateResult> {
  const me = await requireUser();
  const kind = input?.kind;
  if (!KINDS.includes(kind)) return { ok: false, error: "Pick POST, GP or Story." };

  const body = String(input.body ?? "").trim();
  if (body.length > 1000) return { ok: false, error: "Max 1,000 characters." };
  if (kind === "post" && !body) return { ok: false, error: "Write something first." };
  const gameId = Number.isInteger(input.gameId) && (input.gameId as number) > 0 ? (input.gameId as number) : null;

  const mediaPath = input.mediaPath || null;
  const thumbPath = input.thumbPath || null;
  const mediaType = mediaPath ? input.mediaType : null;
  const supabase = await createClient();
  const cleanup = async () => {
    const paths = [mediaPath, thumbPath].filter((p): p is string => Boolean(p) && isOwnMediaPath(p!, me, kind));
    if (paths.length) await supabase.storage.from(MEDIA_BUCKET).remove(paths);
  };

  // Media rules per kind.
  if ((kind === "gp" || kind === "story") && !mediaPath) {
    return { ok: false, error: kind === "gp" ? "Add a clip first." : "Add a photo or a video first." };
  }
  if (mediaPath) {
    if (!mediaType || !ACCEPTS[kind].includes(mediaType)) {
      await cleanup();
      return { ok: false, error: kind === "post" ? "POST's take images. Videos go in a GP." : "That file type is not supported." };
    }
    if (!isOwnMediaPath(mediaPath, me, kind)) return { ok: false, error: "Upload failed. Try again." };
    if (thumbPath && (!isOwnMediaPath(thumbPath, me, kind) || !thumbPath.endsWith("-thumb.jpg") || mediaType !== "video"))
      return { ok: false, error: "Upload failed. Try again." };
  }

  let duration: number | null = null;
  if (mediaType === "video") {
    const d = Number(input.durationS);
    if (!Number.isFinite(d) || d <= 0) {
      await cleanup();
      return { ok: false, error: "We could not read the clip length. Try another file." };
    }
    if (clipTooLong(d)) {
      await cleanup();
      return { ok: false, error: tooLongMessage(kind, d) };
    }
    duration = Math.min(60, Math.round(d * 100) / 100);
  }

  // The file must really be there, with the type and size it claims.
  if (mediaPath) {
    const { data: info, error } = await supabase.storage.from(MEDIA_BUCKET).info(mediaPath);
    const type = info?.contentType ?? "";
    const size = info?.size ?? 0;
    if (error || !info) return { ok: false, error: "Upload failed. Try again." };
    if (!type.startsWith(`${mediaType}/`) || size > (mediaType === "video" ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES)) {
      await cleanup();
      return { ok: false, error: "That file is too big or not a supported type." };
    }
  }

  const url = (p: string | null) => (p ? supabase.storage.from(MEDIA_BUCKET).getPublicUrl(p).data.publicUrl : null);
  const { data, error } = await supabase
    .from("posts")
    .insert({
      author_id: me,
      kind,
      body,
      game_id: gameId,
      media_url: url(mediaPath),
      media_type: mediaType,
      thumbnail_url: url(thumbPath),
      duration_s: duration,
    })
    .select("id")
    .single();

  if (error || !data) {
    console.error("createContent", error?.code, error?.message);
    await cleanup();
    if (error?.code === "23514" && mediaType === "video") return { ok: false, error: tooLongMessage(kind, duration ?? 61) };
    return { ok: false, error: "Could not post. Try again." };
  }

  revalidatePath("/feed");
  revalidatePath("/gps");
  revalidatePath("/u/[username]", "page");
  return { ok: true, href: kind === "gp" ? "/gps" : kind === "story" ? "/feed" : `/post/${data.id}` };
}

/** Marks a story as seen by me (feeds the ring). Own stories are not counted. */
export async function markStorySeen(postId: number) {
  const me = await getUserId();
  if (!me || !Number.isInteger(postId)) return;
  const supabase = await createClient();
  await supabase.from("post_views").upsert({ post_id: postId, profile_id: me }, { ignoreDuplicates: true });
}

/** Deletes one of my stories and its files. */
export async function deleteStory(postId: number) {
  const me = await requireUser();
  const supabase = await createClient();
  const { data: row } = await supabase
    .from("posts")
    .select("id, media_url, thumbnail_url")
    .eq("id", postId)
    .eq("author_id", me)
    .eq("kind", "story")
    .maybeSingle();
  if (!row) return;
  const { error } = await supabase.from("posts").delete().eq("id", postId).eq("author_id", me);
  if (error) return;
  const paths = [pathFromPublicUrl(row.media_url), pathFromPublicUrl(row.thumbnail_url)].filter(
    (p): p is string => Boolean(p) && p!.startsWith(`${me}/`),
  );
  if (paths.length) await supabase.storage.from(MEDIA_BUCKET).remove(paths);
  revalidatePath("/feed");
}
