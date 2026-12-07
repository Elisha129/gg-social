import type { Metadata } from "next";
import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { PostCard } from "@/components/PostCard";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { cleanSearch, getScores, hydratePosts, PROFILE_LITE } from "@/lib/data";
import { compact, num } from "@/lib/format";
import { createClient, getUserId } from "@/lib/supabase/server";
import type { FeedPost, ProfileLite } from "@/lib/types";

export const metadata: Metadata = { title: "Find" };

const TABS = [
  { key: "players", label: "Players" },
  { key: "games", label: "Games" },
  { key: "ranks", label: "Ranks" },
] as const;
type Tab = (typeof TABS)[number]["key"];

export default async function FindPage({ searchParams }: PageProps<"/search">) {
  const sp = await searchParams;
  const q = cleanSearch(typeof sp.q === "string" ? sp.q : "");
  const gameId = Number(sp.game) || null;
  const tab: Tab = TABS.some((t) => t.key === sp.tab) ? (sp.tab as Tab) : "players";
  const me = await getUserId();

  if (gameId) return <GameHub gameId={gameId} me={me} />;

  const href = (t: Tab) => `/search?tab=${t}${q ? `&q=${encodeURIComponent(q)}` : ""}`;

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="type-poster text-7xl sm:text-8xl">Find</h1>
      <form role="search" className="mt-6">
        <input type="hidden" name="tab" value={tab === "ranks" ? "players" : tab} />
        <label className="flex h-14 items-center gap-3 bg-surface px-5 focus-within:shadow-[inset_0_0_0_2px_var(--color-cyan)]" style={{ clipPath: "polygon(0 0, calc(100% - 14px) 0, 100% 14px, 100% 100%, 0 100%)" }}>
          <svg viewBox="0 0 24 24" className="size-5 shrink-0 text-muted" aria-hidden>
            <circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" strokeWidth="2" />
            <path d="M15.5 15.5L21 21" stroke="currentColor" strokeWidth="2" />
          </svg>
          <input name="q" defaultValue={q} placeholder="Players, games" aria-label="Search" className="h-full flex-1 bg-transparent text-lg text-frost placeholder:text-muted/70 focus:outline-none" />
          {q && (
            <Link href={`/search?tab=${tab}`} className="font-mono text-xs text-muted uppercase hover:text-frost">
              Clear
            </Link>
          )}
        </label>
      </form>

      <nav className="mt-6 flex gap-8 border-b border-line" aria-label="Find sections">
        {TABS.map((t) => (
          <Link key={t.key} href={href(t.key)} aria-current={tab === t.key ? "page" : undefined} className="tab">
            {t.label}
          </Link>
        ))}
      </nav>

      {tab === "players" && <Players q={q} me={me} />}
      {tab === "games" && <Games q={q} />}
      {tab === "ranks" && <Ranks me={me} />}
    </div>
  );
}

async function Players({ q, me }: { q: string; me: string | null }) {
  const supabase = await createClient();
  let query = supabase.from("profiles").select(PROFILE_LITE).limit(30);
  query = q ? query.or(`username.ilike.*${q}*,display_name.ilike.*${q}*`).order("username") : query.order("created_at", { ascending: false });
  const { data } = await query;
  const players = ((data ?? []) as ProfileLite[]).filter((p) => p.id !== me);
  const scores = await getScores(supabase, players.map((p) => p.id));
  if (!players.length) return <Empty line={q ? `Nothing for "${q}".` : "No players yet."} />;
  return (
    <>
      <p className="eyebrow mt-6 mb-2">{q ? `Results · ${players.length}` : "New on GG"}</p>
      <ul className="border-t border-line">
        {players.map((p) => {
          const s = scores.get(p.id);
          return (
            <li key={p.id} className="hair">
              <Link href={`/u/${p.username}`} className="flex items-center gap-3 px-1 py-3 hover:bg-surface/40">
                <Avatar profile={p} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate font-bold" dir="auto">{p.display_name}</span>
                    {p.is_verified && <VerifiedBadge />}
                  </span>
                  <span className="block truncate font-mono text-xs text-muted">@{p.username}</span>
                </span>
                {s && (
                  <span className="text-right">
                    <span className="num block text-lg leading-none text-cyan">{Math.round(s.score)}</span>
                    <span className="font-mono text-[10px] tracking-wider text-muted uppercase">score</span>
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}

async function Games({ q }: { q: string }) {
  const supabase = await createClient();
  let query = supabase.from("games").select("id, name").order("name").limit(60);
  if (q) query = query.ilike("name", `%${q}%`);
  const [{ data: games }, { data: plays }] = await Promise.all([query, supabase.from("profile_games").select("game_id").limit(5000)]);
  const counts = new Map<number, number>();
  for (const r of plays ?? []) counts.set(r.game_id, (counts.get(r.game_id) ?? 0) + 1);
  const list = (games ?? []).sort((a, b) => (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0));
  if (!list.length) return <Empty line={`Nothing for "${q}".`} />;
  return (
    <ul className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3">
      {list.map((g, i) => (
        <li key={g.id}>
          <Link href={`/search?game=${g.id}`} className="card press flex h-28 flex-col justify-between p-4 hover:bg-raised">
            <span className="font-mono text-[11px] text-muted">{String(i + 1).padStart(2, "0")}</span>
            <span>
              <span className="type-title line-clamp-2 block text-xl">{g.name}</span>
              <span className="num text-xs text-cyan">{compact(counts.get(g.id) ?? 0)} players</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

async function Ranks({ me }: { me: string | null }) {
  const supabase = await createClient();
  const scores = await getScores(supabase);
  const ranked = [...scores.entries()].sort((a, b) => b[1].score - a[1].score);
  if (!ranked.length) return <Empty line="Rank pending." sub="Scores appear once players link Steam." />;
  const { data } = await supabase.from("profiles").select(PROFILE_LITE).in("id", ranked.slice(0, 100).map(([id]) => id).concat(me ?? []));
  const pmap = new Map(((data ?? []) as ProfileLite[]).map((p) => [p.id, p]));
  const myIdx = me ? ranked.findIndex(([id]) => id === me) : -1;
  const myRow = myIdx >= 0 ? ranked[myIdx] : null;

  return (
    <>
      <div className="mt-6 mb-2 flex items-baseline justify-between">
        <p className="eyebrow">All games · overall</p>
        <p className="num text-xs text-muted">{num(ranked.length)} players</p>
      </div>
      <ol className="border-t border-line">
        {ranked.slice(0, 100).map(([id, s], i) => {
          const p = pmap.get(id);
          if (!p) return null;
          const top = i < 3;
          const isMe = id === me;
          return (
            <li key={id} className={`hair ${isMe ? "bg-surface" : ""}`} style={isMe ? { boxShadow: "inset 2px 0 0 var(--color-cyan)" } : top ? { boxShadow: `inset 2px 0 0 ${i === 0 ? "var(--color-frost)" : "var(--color-line-hi)"}` } : undefined}>
              <Link href={`/u/${p.username}`} className={`flex items-center gap-3 pr-1 pl-4 hover:bg-surface/40 ${top ? "py-4" : "py-2.5"}`}>
                <span className={`num w-7 text-right ${top ? "text-2xl text-frost" : "text-sm text-muted"}`}>{i + 1}</span>
                <Avatar profile={p} size={top ? "md" : "sm"} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className={`truncate font-bold ${top ? "font-display text-lg uppercase" : "text-sm"}`} dir="auto">{p.display_name}</span>
                    {p.is_verified && <VerifiedBadge />}
                  </span>
                  <span className="block truncate font-mono text-[11px] text-muted">
                    {s.player_type === "skilled" ? "Skilled" : s.player_type === "persistent" ? "Persistent" : "Player"}
                    {s.percentile != null && ` · top ${num(100 - s.percentile)}%`}
                  </span>
                </span>
                <span className={`num ${top ? "text-2xl" : "text-base"} text-cyan`}>{Math.round(s.score)}</span>
              </Link>
            </li>
          );
        })}
      </ol>

      {myRow && (
        <div className="sticky z-10 mt-4" style={{ bottom: "calc(env(safe-area-inset-bottom) + 92px)" }}>
          <div className="flex items-center gap-3 bg-surface py-3 pr-4 pl-4" style={{ boxShadow: "inset 0 0 0 1px var(--color-line), inset 2px 0 0 var(--color-cyan)" }}>
            <span className="eyebrow text-frost">You</span>
            <span className="num text-sm text-muted">#{num(myIdx + 1)}</span>
            <span className="flex-1" />
            {/* GG Pink: the one key number on this screen */}
            <span className="num text-2xl text-pink">{Math.round(myRow[1].score)}</span>
          </div>
        </div>
      )}
    </>
  );
}

async function GameHub({ gameId, me }: { gameId: number; me: string | null }) {
  const supabase = await createClient();
  const [{ data: game }, { data: rows }, { data: playerRows }] = await Promise.all([
    supabase.from("games").select("id, name").eq("id", gameId).maybeSingle(),
    supabase.from("post_feed").select("*").eq("game_id", gameId).eq("kind", "post").order("created_at", { ascending: false }).limit(20),
    supabase.from("profile_games").select("profile_id").eq("game_id", gameId).limit(24),
  ]);
  if (!game) return <Empty line="Game not found." />;
  const posts = await hydratePosts(supabase, (rows ?? []) as FeedPost[], me);
  const ids = (playerRows ?? []).map((r) => r.profile_id);
  const { data: people } = ids.length ? await supabase.from("profiles").select(PROFILE_LITE).in("id", ids) : { data: [] };

  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/search?tab=games" className="eyebrow hover:text-frost">
        ← Games
      </Link>
      <h1 className="type-poster mt-3 text-6xl sm:text-7xl">{game.name}</h1>
      <p className="num mt-2 text-sm text-cyan">{compact(ids.length)} players on GG</p>
      {(people ?? []).length > 0 && (
        <div className="no-scrollbar -mx-4 mt-6 flex gap-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          {((people ?? []) as ProfileLite[]).map((p) => (
            <Link key={p.id} href={`/u/${p.username}`} className="flex w-16 shrink-0 flex-col items-center gap-2">
              <Avatar profile={p} size="lg" />
              <span className="w-full truncate text-center text-[11px] text-muted">{p.username}</span>
            </Link>
          ))}
        </div>
      )}
      <div className="mt-8 border-t border-line">
        <div className="-mx-4 sm:mx-0">
          {posts.length ? posts.map((p) => <PostCard key={p.id} post={p} myId={me} />) : <Empty line="No posts for this game yet." />}
        </div>
      </div>
    </div>
  );
}

function Empty({ line, sub }: { line: string; sub?: string }) {
  return (
    <div className="py-16 text-center">
      <p className="type-title text-4xl">{line}</p>
      {sub && <p className="mt-2 text-muted">{sub}</p>}
    </div>
  );
}
