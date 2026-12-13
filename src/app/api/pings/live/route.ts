import { NextResponse, type NextRequest } from "next/server";
import { getLivePings } from "@/lib/data";
import { createClient, getUserId } from "@/lib/supabase/server";

/** Oldest a banner may be: a player back after a day gets "Pings" in the header, not a flood of banners. */
const MAX_AGE_MS = 10 * 60_000;

/**
 * Live top banners: pings newer than `since` (ISO). Without `since` it only returns the server's
 * clock, so the first call sets the starting point and nothing old pops up.
 */
export async function GET(req: NextRequest) {
  const me = await getUserId();
  if (!me) return NextResponse.json({ error: "signed out" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  const now = new Date().toISOString();
  const raw = req.nextUrl.searchParams.get("since");
  const t = raw ? Date.parse(raw) : NaN;
  if (Number.isNaN(t)) return NextResponse.json({ now, items: [] }, { headers: { "Cache-Control": "no-store" } });
  const since = new Date(Math.max(t, Date.now() - MAX_AGE_MS)).toISOString();
  const items = await getLivePings(await createClient(), me, since);
  return NextResponse.json({ now, items }, { headers: { "Cache-Control": "no-store" } });
}
