import { timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Daily cleanup (security review S-08, migration 0009). Removes from the public buckets the files
 * of removed content, expired stories, deleted posts and replaced avatars, then deletes story rows
 * that expired more than 7 days ago. Called by Vercel Cron (vercel.json) with
 * `Authorization: Bearer $CRON_SECRET`; anything else gets a 404.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  if (!secret || given.length !== want.length || !timingSafeEqual(given, want)) {
    return new Response("Not found", { status: 404 });
  }

  const admin = createAdminClient();
  if (!admin) return Response.json({ error: "service role key not set" }, { status: 503 });

  let removed = 0;
  // A few rounds of up to 500 files each, so one run stays inside the time limit.
  for (let round = 0; round < 4; round++) {
    const { data, error } = await admin.rpc("media_cleanup_candidates", { lim: 500 });
    if (error) {
      console.error("media-cleanup candidates", error.code, error.message);
      return Response.json({ error: "candidates failed", removed }, { status: 500 });
    }
    const rows = (data ?? []) as { bucket_id: string; name: string }[];
    if (!rows.length) break;
    for (const bucket of ["media", "avatars"]) {
      const names = rows.filter((r) => r.bucket_id === bucket).map((r) => r.name);
      for (let i = 0; i < names.length; i += 100) {
        const { error: rmError } = await admin.storage.from(bucket).remove(names.slice(i, i + 100));
        if (rmError) {
          console.error("media-cleanup remove", bucket, rmError.message);
          return Response.json({ error: "remove failed", removed }, { status: 500 });
        }
        removed += Math.min(100, names.length - i);
      }
    }
    if (rows.length < 500) break;
  }

  const { data: purged, error: purgeError } = await admin.rpc("purge_expired_stories");
  if (purgeError) console.error("media-cleanup purge", purgeError.code, purgeError.message);
  return Response.json({ ok: true, removed, storiesPurged: purged ?? 0 });
}
