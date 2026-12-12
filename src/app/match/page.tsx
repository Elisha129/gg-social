import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { AllyState } from "@/app/actions";
import { AllyButton } from "@/components/AllyButton";
import { Avatar } from "@/components/Avatar";
import { FollowButton } from "@/components/FollowButton";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { EmptyState } from "@/components/EmptyState";
import { PageTitle } from "@/components/PageTitle";
import { RANK_HREF, Unranked } from "@/components/Unranked";
import { getProvisional, getScores, PROFILE_LITE } from "@/lib/data";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getOfficialId } from "@/lib/official";
import type { ProfileLite } from "@/lib/types";
import { ReadyToggle } from "@/components/ux/ReadyToggle";

export const metadata: Metadata = { title: "Match" };

type Rival = { profile_id: string; game_id: number; score: number | null; my_score: number | null; gap: number | null; shared_games: number };
type Mate = { profile_id: string; platform_id: string; shared_games: number; fit: number; covers_game: number | null };

export default async function MatchPage() {
  const me = await getUserId();
  if (!me) redirect("/login?next=/match");
  const supabase = await createClient();

  const [rivalsRes, matesRes, myScores, { data: mine }] = await Promise.all([
    supabase.rpc("match_rivals", { target: me, lim: 12 }),
    supabase.rpc("match_teammates", { target: me, lim: 12 }),
    getScores(supabase, [me]),
    supabase.from("profiles").select("steam_id64").eq("id", me).maybeSingle(),
  ]);
  const ranked = myScores.has(me);
  // A Provisional score (setup) is shown on the card but never used for matching.
  const provisional = ranked ? undefined : await getProvisional(supabase, me);
  const steamLinked = Boolean(mine?.steam_id64);
  // The official GG account is not a player: never a rival or a teammate.
  const official = await getOfficialId(supabase);
  const rivals = ((rivalsRes.data ?? []) as Rival[]).filter((r) => r.profile_id !== official);
  const mates = ((matesRes.data ?? []) as Mate[]).filter((m) => m.profile_id !== official);
  const ids = [...new Set([...rivals.map((r) => r.profile_id), ...mates.map((m) => m.profile_id)])];
  const gameIds = [...new Set([...rivals.map((r) => r.game_id), ...mates.map((m) => m.covers_game)].filter((g): g is number => g != null))];

  const [people, games, platforms, follows, followers, bonds] = await Promise.all([
    ids.length ? supabase.from("profiles").select(PROFILE_LITE).in("id", ids) : Promise.resolve({ data: [] }),
    gameIds.length ? supabase.from("games").select("id, name").in("id", gameIds) : Promise.resolve({ data: [] }),
    supabase.from("platforms").select("id, name"),
    ids.length ? supabase.from("follows").select("following_id").eq("follower_id", me).in("following_id", ids) : Promise.resolve({ data: [] }),
    ids.length ? supabase.from("follows").select("follower_id").eq("following_id", me).in("follower_id", ids) : Promise.resolve({ data: [] }),
    ids.length ? supabase.from("allies").select("requester_id, addressee_id, status").or(`requester_id.eq.${me},addressee_id.eq.${me}`) : Promise.resolve({ data: [] }),
  ]);
  // Ready now (0018): ready players first. Missing column = nobody is ready.
  const { data: readyRows } = await supabase.from("profiles").select("id, ready_until").in("id", [me, ...ids]).gt("ready_until", new Date().toISOString());
  const ready = new Set(((readyRows ?? []) as { id: string }[]).map((r) => r.id));
  const myReady = ((readyRows ?? []) as { id: string; ready_until: string }[]).find((r) => r.id === me)?.ready_until ?? null;
  const readyFirst = <T extends { profile_id: string }>(list: T[]) => [...list].sort((a, b) => Number(ready.has(b.profile_id)) - Number(ready.has(a.profile_id)));
  const pmap = new Map(((people.data ?? []) as ProfileLite[]).map((p) => [p.id, p]));
  const gname = new Map(((games.data ?? []) as { id: number; name: string }[]).map((g) => [g.id, g.name]));
  const platName = new Map(((platforms.data ?? []) as { id: string; name: string }[]).map((p) => [p.id, p.name]));
  const iFollow = new Set(((follows.data ?? []) as { following_id: string }[]).map((f) => f.following_id));
  const followsMe = new Set(((followers.data ?? []) as { follower_id: string }[]).map((f) => f.follower_id));
  const ally = new Map<string, AllyState>();
  for (const b of (bonds.data ?? []) as { requester_id: string; addressee_id: string; status: string }[]) {
    const other = b.requester_id === me ? b.addressee_id : b.requester_id;
    ally.set(other, b.status === "accepted" ? "allies" : b.requester_id === me ? "sent" : "received");
  }

  const actions = (id: string) => (
    <div className="flex flex-wrap gap-2">
      <FollowButton targetId={id} following={iFollow.has(id)} followsMe={followsMe.has(id)} />
      <AllyButton targetId={id} state={ally.get(id) ?? "none"} />
    </div>
  );

  return (
    <div className="mx-auto max-w-4xl">
      <PageTitle eyebrow="Rivals · teammates" accent="up.">
        Match
      </PageTitle>
      <p className="mt-3 hidden max-w-prose text-muted sm:block">
        Rivals play your game at your level. Teammates share your platform and games, and are strong where you are not. Built from GG scores, games and
        platforms.
      </p>
      <ReadyToggle until={myReady} />
      {!ranked && !provisional && rivals.length > 0 && <Unranked variant="strip" mine steamLinked={steamLinked} className="mt-5" />}
      {provisional && (
        <p className="glass mt-5 rounded-[22px] px-5 py-4 text-sm text-frost/85">
          Your <span className="num text-pink">{Math.round(provisional.score)}</span> is Provisional (beta), so these matches use your games only.{" "}
          {steamLinked ? (
            "Your measured score lands after your next Steam sync."
          ) : (
            <Link href="/settings#steam-h" className="font-bold text-cyan underline-offset-4 hover:underline">
              Link Steam for rivals at your level
            </Link>
          )}
        </p>
      )}

      <Section
        title="Rivals"
        sub="Same game, closest skill"
        empty={
          rivals.length === 0 &&
          (ranked ? (
            <EmptyState compact icon="match" title="No rivals yet." body="Add the games you play so we can find players at your level." action={{ href: "/settings", label: "Add your games" }} />
          ) : (
            <EmptyState compact icon="match" title="No rivals yet." body="Rivals are matched on GG score. Get yours to meet them." action={{ href: RANK_HREF, label: "Get ranked" }} />
          ))
        }
      >
        {readyFirst(rivals).map((r, i) => {
          const p = pmap.get(r.profile_id);
          if (!p) return null;
          const game = gname.get(r.game_id) ?? "your game";
          const gap = r.score != null && r.my_score != null ? Math.round(Math.abs(r.score - r.my_score)) : null;
          return (
            <Card key={p.id} p={p} i={i} actions={actions(p.id)} ready={ready.has(p.id)}>
              {r.score != null && r.my_score != null ? (
                <>
                  <span className="text-frost">{game}</span> · <span className="num text-cyan">{Math.round(r.score)}</span> vs your{" "}
                  <span className="num">{Math.round(r.my_score)}</span>
                </>
              ) : (
                <>
                  Also plays <span className="text-frost">{game}</span>
                </>
              )}
              {r.shared_games > 1 && <> · {r.shared_games} shared games</>}
              <Why>
                {gap != null ? (gap <= 3 ? "Dead even in " + game : `${gap} points apart in ${game}`) : `You both play ${game}`}
                {followsMe.has(p.id) ? ", and they scout you" : ""}.
              </Why>
            </Card>
          );
        })}
      </Section>

      <Section
        title="Teammates"
        sub="Same platform, complementary"
        empty={
          mates.length === 0 && (
            <EmptyState compact icon="match" title="No teammates yet." body="Add your platforms and games so we can find your squad." action={{ href: "/settings", label: "Add platforms" }} />
          )
        }
      >
        {readyFirst(mates).map((m, i) => {
          const p = pmap.get(m.profile_id);
          if (!p) return null;
          const plat = platName.get(m.platform_id) ?? m.platform_id;
          const strong = m.covers_game != null ? gname.get(m.covers_game) : undefined;
          return (
            <Card key={p.id} p={p} i={i} actions={actions(p.id)} badge={`${Math.round(m.fit)}% fit`} ready={ready.has(p.id)}>
              <span className="text-frost">{platName.get(m.platform_id) ?? m.platform_id}</span> · {m.shared_games} shared game{m.shared_games === 1 ? "" : "s"}
              {m.covers_game != null && gname.get(m.covers_game) && (
                <>
                  {" "}
                  · strong in <span className="text-frost">{gname.get(m.covers_game)}</span>
                </>
              )}
              <Why>
                Both on {plat}
                {m.shared_games > 0 ? `, ${m.shared_games} game${m.shared_games === 1 ? "" : "s"} in common` : ""}
                {strong ? `, and they cover ${strong} where you're weaker` : ""}.
              </Why>
            </Card>
          );
        })}
      </Section>
    </div>
  );
}

function Section({ title, sub, empty, children }: { title: string; sub: string; empty: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="mt-10 sm:mt-12">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <h2 className="type-poster text-4xl sm:text-5xl">{title}</h2>
        <span className="eyebrow">{sub}</span>
      </div>
      {empty ? (
        <div className="mt-4">{empty}</div>
      ) : (
        <ul className="mt-5 grid gap-3 sm:grid-cols-2">{children}</ul>
      )}
    </section>
  );
}

/** "Why matched": one plain sentence, so a match never feels random. */
function Why({ children }: { children: React.ReactNode }) {
  return (
    <span className="mt-1.5 block text-xs text-frost/70">
      <span className="font-mono text-[10px] tracking-[0.16em] text-cyan uppercase">Why · </span>
      {children}
    </span>
  );
}

function Card({ p, i, badge, actions, ready = false, children }: { p: ProfileLite; i: number; badge?: string; actions: React.ReactNode; ready?: boolean; children: React.ReactNode }) {
  return (
    <li className="reveal" style={{ ["--i" as string]: i }}>
      <div data-spot className="glass flex h-full flex-col gap-4 rounded-[22px] p-4">
        <Link href={`/u/${p.username}`} className="flex items-center gap-3">
          <Avatar profile={p} size="lg" />
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2">
              <span className="truncate font-bold" dir="auto">
                {p.display_name}
              </span>
              {p.is_verified && <VerifiedBadge />}
            </span>
            <span className="block truncate font-mono text-xs text-muted">@{p.username}</span>
          </span>
          {ready && (
            <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-cyan/10 px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider text-cyan uppercase ring-1 ring-cyan/40">
              <span className="live-dot size-1.5 rounded-full bg-cyan" />
              Ready
            </span>
          )}
          {badge && <span className="num shrink-0 text-sm text-cyan">{badge}</span>}
        </Link>
        <div className="text-sm text-muted">{children}</div>
        <div className="mt-auto">{actions}</div>
      </div>
    </li>
  );
}
