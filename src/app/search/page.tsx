import type { Metadata } from "next";
import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { cleanSearch, PROFILE_LITE } from "@/lib/data";
import { createClient, getUserId } from "@/lib/supabase/server";
import type { ProfileLite } from "@/lib/types";

export const metadata: Metadata = { title: "Players" };

export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const raw = (await searchParams).q;
  const q = cleanSearch(typeof raw === "string" ? raw : "");
  const me = await getUserId();
  const supabase = await createClient();

  let query = supabase.from("profiles").select(PROFILE_LITE).limit(30);
  query = q
    ? query.or(`username.ilike.*${q}*,display_name.ilike.*${q}*`).order("username")
    : query.order("created_at", { ascending: false });
  const { data } = await query;
  const players = ((data ?? []) as ProfileLite[]).filter((p) => p.id !== me);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="font-display text-4xl font-black italic">Players</h1>
      <form className="flex gap-2" role="search">
        <input
          name="q"
          defaultValue={q}
          placeholder="Search by name or username"
          aria-label="Search players"
          className="field flex-1"
        />
        <button className="btn-primary" type="submit">
          Search
        </button>
      </form>
      <p className="cap">{q ? `Results for "${q}"` : "Newest players"}</p>
      {players.length === 0 ? (
        <p className="text-muted">No players found.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {players.map((p) => (
            <li key={p.id}>
              <Link href={`/u/${p.username}`} className="panel flex items-center gap-3 hover:bg-surface">
                <Avatar profile={p} />
                <div className="min-w-0">
                  <p className="truncate font-bold" dir="auto">
                    {p.display_name}
                  </p>
                  <p className="truncate font-mono text-xs text-muted">@{p.username}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
