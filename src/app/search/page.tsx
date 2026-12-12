import type { Metadata } from "next";
import Link from "next/link";
import { PinnedMe } from "@/components/PinnedMe";
import { Avatar } from "@/components/Avatar";
import { GameArt } from "@/components/GameArt";
import { PlatformChip } from "@/components/PlatformChip";
import { EmptyState, type EmptyIcon } from "@/components/EmptyState";
import { PageTitle } from "@/components/PageTitle";
import { RANK_HREF, Unranked } from "@/components/Unranked";
import { PostCard } from "@/components/PostCard";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { cleanSearch, getScores, hydratePosts, PROFILE_LITE } from "@/lib/data";
import { compact, num } from "@/lib/format";
import { getGameRanking, getRankedGames } from "@/lib/skill";
import { isOfficial } from "@/lib/official";
import { createClient, getUserId } from "@/lib/supabase/server";
import { RecentSearches } from "@/components/ux/RecentSearches";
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
  const gameRank = Number(sp.game_rank) || null;
  const tab: Tab = TABS.some((t) => t.key === sp.tab) ? (sp.tab as Tab) : "players";
  const me = await getUserId();

  if (gameId) return <GameHub gameId={gameId} me={me} />;

  const href = (t: Tab) => `/search?tab=${t}${q ? `&q=${encodeURIComponent(q)}` : ""}`;

  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle eyebrow="Players · games · ranks" accent="yours.">
        Find
      </PageTitle>
      <form role="search" className="mt-4 sm:mt-6">
        <input type="hidden" name="tab" value={tab === "ranks" ? "players" : tab} />
        <label data-spot className="glass flex h-14 items-center sm:h-16 gap-3 rounded-full px-6 focus-within:shadow-[0_0_0_2px_var(--color-cyan),0_0_30px_rgb(25_230_255/.3)]">
          <svg viewBox="0 0 24 24" className="size-5 shrink-0 text-muted" aria-hidden>
            <circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" strokeWidth="2" />
            <path d="M15.5 15.5L21 21" stroke="currentColor" strokeWidth="2" />
          </svg>
          <input name="q" defaultValue={q} placeholder="Players, games, posts" aria-label="Search" className="h-full flex-1 bg-transparent text-lg text-frost placeholder:text-muted/70 focus:outline-none" />
          {q && (
            <Link href={`/search?tab=${tab}`} className="font-mono text-xs text-muted uppercase hover:text-frost">
              Clear
            </Link>
          )}
        </label>
      </form>
      <RecentSearches q={q} />
      {q && <TopResults q={q} tab={tab} me={me} />}

      <nav className="mt-4 inline-flex gap-1 sm:mt-6 rounded-full bg-void/50 p-1.5 ring-1 ring-frost/10 backdrop-blur-xl" aria-label="Find sections">
        {TABS.map((t) => (
          <Link key={t.key} href={href(t.key)} aria-current={tab === t.key ? "page" : undefined} className={`press rounded-full px-5 py-2 font-display text-sm font-black tracking-[0.1em] uppercase ${tab === t.key ? "bg-frost text-void" : "text-muted hover:text-frost"}`}>
            {t.label}
          </Link>
        ))}
      </nav>

      {tab === "players" && <Players q={q} me={me} />}
      {tab === "games" && <Games q={q} />}
      {tab === "ranks" && <Ranks me={me} gameRank={gameRank} />}

      <nav aria-label="Play together" className="mt-10 grid grid-cols-2 gap-3">
        {[
          { href: "/match", t: "Match", d: "Rivals at your level, teammates who fill your gaps." },
          { href: "/ask", t: "Ask", d: "Questions answered by the best players of each game." },
        ].map((l) => (
          <Link key={l.href} href={l.href} data-spot className="glass press rounded-[22px] p-5 hover:bg-frost/5">
            <span className="type-title block text-3xl">{l.t} →</span>
            <span className="mt-1 block text-sm text-muted">{l.d}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}

type Supa = Awaited<ReturnType<typeof createClient>>;

/** Ids from a typo-tolerant search RPC, best match first; null when the RPC is missing (0018 not run). */
async function fuzzyIds<T extends string | number>(supabase: Supa, fn: "search_players" | "search_games", q: string): Promise<T[] | null> {
  const { data, error } = await supabase.rpc(fn, { q, lim: 30 });
  if (error) return null;
  return ((data ?? []) as { id: T }[]).map((r) => r.id);
}

function byOrder<R extends { id: string | number }>(rows: R[], ids: (string | number)[] | null): R[] {
  if (!ids) return rows;
  const at = new Map(ids.map((id, i) => [id, i]));
  return [...rows].sort((a, b) => (at.get(a.id) ?? 99) - (at.get(b.id) ?? 99));
}

/**
 * One search box: whatever tab you're on, the box also searches the other things. Games show as
 * chips on the Players tab, players as chips on the Games tab, and matching posts below.
 */
async function TopResults({ q, tab, me }: { q: string; tab: Tab; me: string | null }) {
  const supabase = await createClient();
  const [gameIds, playerIds, postRows] = await Promise.all([
    tab !== "games" ? fuzzyIds<number>(supabase, "search_games", q) : Promise.resolve(null),
    tab === "games" ? fuzzyIds<string>(supabase, "search_players", q) : Promise.resolve(null),
    supabase.from("post_feed").select("*").eq("kind", "post").eq("status", "visible").ilike("body", `%${q}%`).order("created_at", { ascending: false }).limit(3),
  ]);
  const [games, players] = await Promise.all([
    tab !== "games"
      ? gameIds
        ? gameIds.length
          ? supabase.from("games").select("id, name").in("id", gameIds.slice(0, 4))
          : Promise.resolve({ data: [] as { id: number; name: string }[] })
        : supabase.from("games").select("id, name").ilike("name", `%${q}%`).limit(4)
      : Promise.resolve({ data: [] as { id: number; name: string }[] }),
    tab === "games"
      ? playerIds
        ? playerIds.length
          ? supabase.from("profiles").select(PROFILE_LITE).in("id", playerIds.slice(0, 4))
          : Promise.resolve({ data: [] as ProfileLite[] })
        : supabase.from("profiles").select(PROFILE_LITE).or(`username.ilike.*${q}*,display_name.ilike.*${q}*`).limit(4)
      : Promise.resolve({ data: [] as ProfileLite[] }),
  ]);
  const posts = await hydratePosts(supabase, (postRows.data ?? []) as FeedPost[], me);
  const g = byOrder((games.data ?? []) as { id: number; name: string }[], gameIds);
  const p = byOrder((players.data ?? []) as ProfileLite[], playerIds);
  if (!g.length && !p.length && !posts.length) return null;
  return (
    <section aria-label="Also matching" className="mt-4 space-y-3">
      {(g.length > 0 || p.length > 0) && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[11px] tracking-[0.16em] text-muted uppercase">{g.length ? "Games" : "Players"}</span>
          {g.map((x) => (
            <Link key={x.id} href={`/search?game=${x.id}`} className="flex items-center gap-2 rounded-full py-1 ps-1 pe-3 text-sm ring-1 ring-frost/15 hover:bg-raised">
              <GameArt name={x.name} label={false} className="size-6 rounded-full" />
              {x.name}
            </Link>
          ))}
          {p.map((x) => (
            <Link key={x.id} href={`/u/${x.username}`} className="flex items-center gap-2 rounded-full py-1 ps-1 pe-3 text-sm ring-1 ring-frost/15 hover:bg-raised">
              <Avatar profile={x} size="sm" />
              {x.display_name}
            </Link>
          ))}
        </div>
      )}
      {posts.length > 0 && (
        <details className="group">
          <summary className="cursor-pointer list-none font-mono text-[11px] tracking-[0.16em] text-muted uppercase hover:text-frost [&::-webkit-details-marker]:hidden">
            Posts · {posts.length} <span className="group-open:hidden">· Show</span>
          </summary>
          <div className="mt-2 space-y-3">
            {posts.map((x, i) => (
              <PostCard key={x.id} post={x} myId={me} index={i} />
            ))}
          </div>
        </details>
      )}
    </section>
  );
}

async function Players({ q, me }: { q: string; me: string | null }) {
  const supabase = await createClient();
  let query = supabase.from("profiles").select(PROFILE_LITE).limit(30);
  // "New on GG" shows players who have claimed a tag; fresh "Player · player123456" accounts mid-setup
  // read as empty bots. Search still finds everyone.
  // Typo tolerant (0018): trigram match, best first. Falls back to a plain contains-match.
  const fuzzy = q ? await fuzzyIds(supabase, "search_players", q) : null;
  query = fuzzy
    ? query.in("id", fuzzy)
    : q
      ? query.or(`username.ilike.*${q}*,display_name.ilike.*${q}*`).order("username")
      : query.not("token_claimed_at", "is", null).order("created_at", { ascending: false });
  const { data } = await query;
  const players = byOrder((data ?? []) as ProfileLite[], fuzzy).filter((p) => p.id !== me);
  const ids = players.map((p) => p.id);
  const [scores, mains, plays] = await Promise.all([
    getScores(supabase, ids),
    ids.length ? supabase.from("profiles").select("id, main_game_id").in("id", ids) : Promise.resolve({ data: [] as { id: string; main_game_id: number | null }[] }),
    ids.length ? supabase.from("profile_games").select("profile_id, game_id, platform_id, games(name)").in("profile_id", ids) : Promise.resolve({ data: [] }),
  ]);
  // Main game + platform per player, so a row says what they play and where.
  const mainOf = new Map((mains.data ?? []).map((r) => [r.id as string, r.main_game_id as number | null]));
  type Play = { profile_id: string; game_id: number; platform_id: string | null; games: { name: string } | null };
  const playOf = new Map<string, Play>();
  for (const r of (plays.data ?? []) as unknown as Play[]) {
    const cur = playOf.get(r.profile_id);
    if (!cur || mainOf.get(r.profile_id) === r.game_id) playOf.set(r.profile_id, r);
  }
  if (!players.length)
    return q ? (
      <Empty icon="search" line={`No players match "${q}".`} sub="Check the G TOKEN spelling, or browse who's new." action={{ href: "/search?tab=players", label: "See new players" }} />
    ) : (
      <Empty icon="search" line="No players yet." sub="You're early. Invite your squad and claim the top spots." action={{ href: "/search?tab=ranks", label: "See ranks" }} />
    );
  return (
    <>
      <p className="eyebrow mt-6 mb-2">{q ? `Results · ${players.length}` : "New on GG"}</p>
      <ul className="grid gap-2 sm:grid-cols-2">
        {players.map((p, i) => {
          const s = scores.get(p.id);
          // The official account is the platform, not a player: no game line.
          const play = isOfficial(p) ? undefined : playOf.get(p.id);
          return (
            <li key={p.id} className="reveal" style={{ ["--i" as string]: i }}>
              <Link href={`/u/${p.username}`} data-spot className="glass flex items-center gap-3 rounded-[22px] p-3.5 hover:bg-frost/5">
                <Avatar profile={p} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate font-bold" dir="auto">{p.display_name}</span>
                    {p.is_verified && <VerifiedBadge />}
                  </span>
                  <span className="block truncate font-mono text-xs text-muted">@{p.username}</span>
                  {play?.games && (
                    <span className="mt-1 flex min-w-0 items-center gap-1.5 text-xs text-frost/80">
                      <span className="truncate">{play.games.name}</span>
                      {play.platform_id && <PlatformChip id={play.platform_id} />}
                    </span>
                  )}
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
  let query = supabase.from("games").select("id, name, cover_url, game_platforms(platform_id)").order("name").limit(60);
  const fuzzy = q ? await fuzzyIds(supabase, "search_games", q) : null;
  if (fuzzy) query = query.in("id", fuzzy);
  else if (q) query = query.ilike("name", `%${q}%`);
  const [{ data: games }, { data: plays }] = await Promise.all([query, supabase.from("profile_games").select("game_id").limit(5000)]);
  const counts = new Map<number, number>();
  for (const r of plays ?? []) counts.set(r.game_id, (counts.get(r.game_id) ?? 0) + 1);
  type G = { id: number; name: string; cover_url: string | null; game_platforms: { platform_id: string }[] | null };
  const list = fuzzy
    ? byOrder((games ?? []) as unknown as G[], fuzzy)
    : ((games ?? []) as unknown as G[]).sort((a, b) => (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0));
  if (!list.length) return <Empty icon="search" line={`No games match "${q}".`} sub="Try a shorter name, like part of the title." action={{ href: "/search?tab=games", label: "All games" }} />;
  return (
    <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
      {list.map((g, i) => (
        <li key={g.id}>
          <Link href={`/search?game=${g.id}`} className="group press relative block aspect-[3/4] overflow-hidden rounded-[22px] ring-1 ring-frost/10">
            <GameArt name={g.name} cover={g.cover_url} label={false} className="absolute inset-0 size-full transition-transform duration-700 ease-[var(--ease-out)] group-hover:scale-110" />
            <span className="absolute inset-0 bg-gradient-to-t from-void via-void/30 to-transparent" />
            <span className="absolute top-3 left-3 font-mono text-[11px] text-frost/70">{String(i + 1).padStart(2, "0")}</span>
            <span className="absolute inset-x-3 bottom-3">
              <span className="type-title line-clamp-2 block text-2xl">{g.name}</span>
              <span className="num mt-1 flex items-center gap-1.5 text-xs text-cyan">
                <span className="live-dot size-1.5 rounded-full bg-cyan" />
                {compact(counts.get(g.id) ?? 0)} players
              </span>
              {(g.game_platforms?.length ?? 0) > 0 && (
                <span className="mt-2 flex flex-wrap gap-1">
                  {g.game_platforms!.slice(0, 4).map((r) => <PlatformChip key={r.platform_id} id={r.platform_id} />)}
                  {g.game_platforms!.length > 4 && <span className="font-mono text-[9px] text-muted">+{g.game_platforms!.length - 4}</span>}
                </span>
              )}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

async function Ranks({ me, gameRank }: { me: string | null; gameRank: number | null }) {
  const supabase = await createClient();
  const [scores, rankedGames] = await Promise.all([getScores(supabase), getRankedGames(supabase)]);
  const current = gameRank ? rankedGames.find((g) => g.id === gameRank) : undefined;
  const ranked = current
    ? (await getGameRanking(supabase, current.id)).map(({ id, s }) => [id, s] as const)
    : [...scores.entries()].sort((a, b) => b[1].score - a[1].score);
  const chips = rankedGames.length > 0 && (
    <nav aria-label="Rank by game" className="no-scrollbar -mx-4 mt-6 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
      {[{ id: 0, name: "Overall" }, ...rankedGames].map((g) => {
        const on = (current?.id ?? 0) === g.id;
        return (
          <Link
            key={g.id}
            href={g.id ? `/search?tab=ranks&game_rank=${g.id}` : "/search?tab=ranks"}
            aria-current={on ? "page" : undefined}
            className={`press shrink-0 rounded-full px-4 py-1.5 font-mono text-[11px] font-bold tracking-[0.12em] whitespace-nowrap uppercase ring-1 ${on ? "bg-cyan/15 text-cyan ring-cyan/50" : "text-muted ring-frost/10 hover:text-frost"}`}
          >
            {g.name}
          </Link>
        );
      })}
    </nav>
  );
  if (!ranked.length)
    return (
      <>
        {chips}
        <Empty icon="match" line="No ranks yet." sub="Scores land when players link Steam. Be first on the board." action={me ? { href: RANK_HREF, label: "Get ranked" } : undefined} />
      </>
    );
  const myIdx = me ? ranked.findIndex(([id]) => id === me) : -1;
  // Past the top 100: show the five players above and below you, so "Jump to me" has a row to land on.
  const near = myIdx >= 100 ? ranked.slice(Math.max(100, myIdx - 5), myIdx + 6).map(([id, s], k) => ({ id, s, i: Math.max(100, myIdx - 5) + k })) : [];
  const { data } = await supabase.from("profiles").select(PROFILE_LITE).in("id", ranked.slice(0, 100).map(([id]) => id).concat(near.map((n) => n.id), me ?? []));
  const pmap = new Map(((data ?? []) as ProfileLite[]).map((p) => [p.id, p]));
  const myRow = myIdx >= 0 ? ranked[myIdx] : null;

  const podium = [1, 0, 2].map((i) => ranked[i]).filter(Boolean);
  const PODIUM = [
    { h: "h-40 sm:h-48", grad: "linear-gradient(180deg, rgb(255 46 136 / .55), rgb(255 46 136 / .05))", glow: "0 0 60px rgb(255 46 136 / .45)" },
    { h: "h-28 sm:h-36", grad: "linear-gradient(180deg, rgb(25 230 255 / .45), rgb(25 230 255 / .04))", glow: "0 0 40px rgb(25 230 255 / .3)" },
    { h: "h-20 sm:h-28", grad: "linear-gradient(180deg, rgb(176 123 255 / .5), rgb(176 123 255 / .04))", glow: "0 0 40px rgb(176 123 255 / .3)" },
  ];

  return (
    <>
      {chips}
      <div className="mt-8 mb-4 flex items-baseline justify-between">
        <p className="eyebrow">{current ? `${current.name} · skill in this game` : "All games · overall · season 1"}</p>
        <p className="num text-xs text-muted">{num(ranked.length)} players</p>
      </div>

      {/* Podium: 2 · 1 · 3 */}
      <div className="grid grid-cols-3 items-end gap-2 sm:gap-4">
        {podium.map(([id, s]) => {
          const place = ranked.findIndex(([x]) => x === id);
          const p = pmap.get(id);
          const st = PODIUM[place];
          if (!p) return <div key={id} />;
          return (
            <Link key={id} href={`/u/${p.username}`} className="reveal group flex flex-col items-center" style={{ ["--i" as string]: place }}>
              <Avatar profile={p} size={place === 0 ? "xl" : "lg"} ring={place === 0 ? "story" : "seen"} />
              <p className={`type-title mt-3 max-w-full truncate ${place === 0 ? "text-3xl" : "text-xl"}`} dir="auto">{p.display_name}</p>
              <p className={`num ${place === 0 ? "text-holo text-3xl" : "text-lg text-frost"}`}>{Math.round(s.score)}</p>
              <div className={`relative mt-3 w-full ${st.h} overflow-hidden rounded-t-[22px]`} style={{ background: st.grad, boxShadow: st.glow }}>
                <div aria-hidden className="absolute inset-0 rounded-t-[22px] ring-1 ring-frost/20 ring-inset" />
                <span className="type-poster absolute inset-x-0 top-2 text-center text-6xl text-frost/90 sm:text-7xl">{place + 1}</span>
              </div>
            </Link>
          );
        })}
      </div>

      <ol className="mt-4 space-y-2">
        {ranked.slice(3, 100).map(([id, s], j) => {
          const i = j + 3;
          const p = pmap.get(id);
          if (!p) return null;
          const isMe = id === me;
          return (
            <li key={id} id={isMe ? "rank-me" : undefined} className="reveal" style={{ ["--i" as string]: j }}>
              <Link
                href={`/u/${p.username}`}
                data-spot
                className={`glass flex items-center gap-4 rounded-[20px] py-3 pr-5 pl-4 ${isMe ? "shadow-[0_0_0_1.5px_var(--color-cyan),0_0_30px_rgb(25_230_255/.25)]" : ""}`}
              >
                <span className="num w-8 text-right text-lg text-muted">{i + 1}</span>
                <Avatar profile={p} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate font-bold" dir="auto">{p.display_name}</span>
                    {p.is_verified && <VerifiedBadge />}
                    {isMe && <span className="rounded-full bg-cyan px-2 py-0.5 font-mono text-[9px] font-bold tracking-widest text-void">YOU</span>}
                  </span>
                  <span className="block truncate font-mono text-[11px] text-muted">
                    {s.player_type === "skilled" ? "Skilled" : s.player_type === "persistent" ? "Persistent" : "Player"}
                    {s.percentile != null && ` · top ${(100 - s.percentile).toFixed(1)}%`}
                  </span>
                </span>
                <span className="hidden h-1.5 w-24 overflow-hidden rounded-full bg-line sm:block" aria-hidden>
                  <span className="block h-full rounded-full bg-[linear-gradient(90deg,#19e6ff,#b07bff)]" style={{ width: `${s.percentile ?? 0}%` }} />
                </span>
                <span className="num text-lg text-cyan">{Math.round(s.score)}</span>
              </Link>
            </li>
          );
        })}
      </ol>

      {near.length > 0 && (
        <>
          <p className="eyebrow mt-8 mb-2 flex items-center gap-3">
            <span className="h-px flex-1 bg-line" />
            Near you
            <span className="h-px flex-1 bg-line" />
          </p>
          <ol className="space-y-2">
            {near.map(({ id, s, i }) => {
              const p = pmap.get(id);
              if (!p) return null;
              const isMe = id === me;
              return (
                <li key={id} id={isMe ? "rank-me" : undefined}>
                  <Link
                    href={`/u/${p.username}`}
                    data-spot
                    className={`glass flex items-center gap-4 rounded-[20px] py-3 pr-5 pl-4 ${isMe ? "shadow-[0_0_0_1.5px_var(--color-cyan),0_0_30px_rgb(25_230_255/.25)]" : ""}`}
                  >
                    <span className="num w-10 text-right text-lg text-muted">{i + 1}</span>
                    <Avatar profile={p} size="sm" />
                    <span className="min-w-0 flex-1 truncate font-bold" dir="auto">{p.display_name}</span>
                    {isMe && <span className="rounded-full bg-cyan px-2 py-0.5 font-mono text-[9px] font-bold tracking-widest text-void">YOU</span>}
                    <span className="num text-lg text-cyan">{Math.round(s.score)}</span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </>
      )}

      {me && !myRow && (
        <div className="sticky z-10 mt-4" style={{ bottom: "calc(env(safe-area-inset-bottom) + 96px)" }}>
          <div className="rounded-[20px] bg-[#120e24]/90 shadow-[0_10px_40px_-10px_rgb(8_7_15/.9)] backdrop-blur-xl">
            <Unranked variant="row" mine />
          </div>
        </div>
      )}

      {myRow && myIdx >= 3 && (
        <PinnedMe targetId="rank-me">
          <div className="flex items-center gap-4 rounded-full bg-[linear-gradient(135deg,rgb(255_46_136/.25),rgb(139_61_255/.25)),linear-gradient(#120e24,#120e24)] py-3 pr-6 pl-3 ring-1 ring-pink/40 backdrop-blur-xl shadow-[0_10px_40px_-10px_rgb(255_46_136/.6)]">
            {pmap.get(myRow[0]) && <Avatar profile={pmap.get(myRow[0])!} size="sm" ring="story" />}
            <span className="font-display text-sm font-black tracking-[0.12em] uppercase">You</span>
            <span className="num text-sm text-frost/80">#{num(myIdx + 1)}</span>
            <span className="flex-1" />
            {/* GG Pink: the one key number on this screen */}
            <span className="num glow-pink text-3xl text-pink">{Math.round(myRow[1].score)}</span>
          </div>
        </PinnedMe>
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
  if (!game) return <Empty icon="search" line="Game not found." sub="It may have been renamed or removed." action={{ href: "/search?tab=games", label: "All games" }} />;
  const posts = await hydratePosts(supabase, (rows ?? []) as FeedPost[], me);
  const ids = (playerRows ?? []).map((r) => r.profile_id);
  const { data: people } = ids.length ? await supabase.from("profiles").select(PROFILE_LITE).in("id", ids) : { data: [] };

  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/search?tab=games" className="eyebrow hover:text-frost">
        ← Games
      </Link>
      <div className="relative mt-4 h-56 overflow-hidden rounded-[32px] sm:h-72">
        <GameArt name={game.name} label={false} className="absolute inset-0 size-full scale-110" />
        <div className="absolute inset-0 bg-gradient-to-t from-void via-void/30 to-transparent" />
        <h1 className="type-poster absolute inset-x-6 bottom-5 text-6xl sm:text-8xl">{game.name}</h1>
      </div>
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
          {posts.length ? (
            posts.map((p) => <PostCard key={p.id} post={p} myId={me} />)
          ) : (
            <Empty icon="post" line="No posts for this game yet." sub={`Start the ${game.name} conversation.`} action={{ href: "/create?type=post", label: "Post about it" }} />
          )}
        </div>
      </div>
    </div>
  );
}

function Empty({ line, sub, action, icon }: { line: string; sub: string; action?: { href: string; label: string }; icon: EmptyIcon }) {
  return <EmptyState className="mt-6" icon={icon} title={line} body={sub} action={action} />;
}
