import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ViewTransition } from "react";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/Avatar";
import { BottleCap, monogram } from "@/components/BottleCap";
import { Badge, BackgroundLayer, EffectLayer, Frame, nameStyle } from "@/components/Cosmetics";
import { CountUp } from "@/components/CountUp";
import { AllyButton } from "@/components/AllyButton";
import { FinishCard } from "@/components/FinishCard";
import { FollowButton } from "@/components/FollowButton";
import { ReportButton } from "@/components/ReportButton";
import { BlockButton } from "@/components/BlockButton";
import { OnAirPlayer } from "@/components/OnAir";
import { GameArt } from "@/components/GameArt";
import { PlayerCard } from "@/components/PlayerCard";
import { PostCard } from "@/components/PostCard";
import { PlatformChip } from "@/components/PlatformChip";
import { ScoreRing } from "@/components/ScoreRing";
import { Sparkline } from "@/components/Sparkline";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { EmptyState } from "@/components/EmptyState";
import { DropTip, PlayerTypeTip, ProTip, SocialTip } from "@/components/Tips";
import { RankCta, Unranked } from "@/components/Unranked";
import { NextGamePick } from "@/components/NextGamePick";
import { ProfileShare } from "@/components/ux/ProfileShare";
import { EditInPlace } from "@/components/ux/EditInPlace";
import { RotationReorder } from "@/components/ux/RotationReorder";
import { SyncChip } from "@/components/ux/SyncChip";
import { SkillBreakdown } from "@/components/SkillBreakdown";
import { getNextPicks, getOverallDetail, getPlayerGameScores } from "@/lib/skill";
import { COUNTER_FLOOR, getDropProgress, getPublicStats, getScores, hydratePosts, scoreOrProvisional } from "@/lib/data";
import { isOfficial } from "@/lib/official";
import { OfficialProfile } from "@/components/OfficialProfile";
import { compact } from "@/lib/format";
import { getLoadout } from "@/lib/loadout";
import { unoptimized } from "@/lib/img";
import { isOnAir } from "@/lib/onair";
import { createClient, getUserId } from "@/lib/supabase/server";
import type { FeedPost, Profile } from "@/lib/types";

export async function generateMetadata({ params }: PageProps<"/u/[username]">): Promise<Metadata> {
  return { title: `@${(await params).username}` };
}

/** Buckets timestamps into the last `days` days (oldest first). */
function perDay(dates: string[], days = 14) {
  const out = new Array(days).fill(0);
  const now = new Date().setHours(23, 59, 59, 999);
  for (const d of dates) {
    const i = days - 1 - Math.floor((now - new Date(d).getTime()) / 86_400_000);
    if (i >= 0 && i < days) out[i]++;
  }
  return out;
}

export default async function ProfilePage({ params, searchParams }: PageProps<"/u/[username]">) {
  const { username } = await params;
  const tabParam = (await searchParams).tab;
  const me = await getUserId();
  const supabase = await createClient();

  const { data: profile } = await supabase.from("profiles").select("*").eq("username", username.toLowerCase()).maybeSingle<Profile>();
  if (!profile) notFound();
  const official = isOfficial(profile);
  // The official account opens on its GP's (the platform tour).
  const tab = tabParam === "gps" || (official && tabParam !== "posts") ? "gps" : "posts";
  const isMe = me === profile.id;
  const loadoutP = getLoadout(supabase, profile.id);

  const [platforms, favs, followers, following, posts, iFollow, followsMe, plays, scores, drop, myPostIds, allyCount, bond] = await Promise.all([
    supabase.from("profile_platforms").select("handle, platforms(id, name, sort)").eq("profile_id", profile.id),
    supabase.from("profile_favorite_games").select("position, games(id, name)").eq("profile_id", profile.id).order("position"),
    supabase.from("follows").select("*", { count: "exact", head: true }).eq("following_id", profile.id),
    supabase.from("follows").select("*", { count: "exact", head: true }).eq("follower_id", profile.id),
    supabase.from("post_feed").select("*").eq("kind", tab === "gps" ? "gp" : "post").eq("author_id", profile.id).order("created_at", { ascending: false }).limit(30),
    me && !isMe ? supabase.from("follows").select("follower_id").eq("follower_id", me).eq("following_id", profile.id).maybeSingle() : Promise.resolve({ data: null }),
    me && !isMe ? supabase.from("follows").select("follower_id").eq("follower_id", profile.id).eq("following_id", me).maybeSingle() : Promise.resolve({ data: null }),
    // "*" so the shelf still loads before 0018 adds profile_games.position.
    supabase.from("profile_games").select("*, games(id, name, cover_url)").eq("profile_id", profile.id),
    getScores(supabase),
    getDropProgress(supabase, profile.id),
    supabase.from("posts").select("id").eq("author_id", profile.id).limit(500),
    supabase.from("allies").select("*", { count: "exact", head: true }).eq("status", "accepted").or(`requester_id.eq.${profile.id},addressee_id.eq.${profile.id}`),
    me && !isMe
      ? supabase.from("allies").select("requester_id, status").or(`and(requester_id.eq.${me},addressee_id.eq.${profile.id}),and(requester_id.eq.${profile.id},addressee_id.eq.${me})`).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  // W4: per-game skill, persistence and next game pick.
  const { data: blockRow } = me && !isMe
    ? await supabase.from("user_blocks").select("blocked_id").eq("blocker_id", me).eq("blocked_id", profile.id).maybeSingle()
    : { data: null };
  const iBlocked = Boolean(blockRow);
  const [gameScores, overallDetail, picks] = await Promise.all([
    getPlayerGameScores(supabase, profile.id),
    getOverallDetail(supabase, profile.id),
    isMe ? getNextPicks(supabase, profile.id) : Promise.resolve([]),
  ]);
  const allyState = !bond.data ? "none" : bond.data.status === "accepted" ? "allies" : bond.data.requester_id === me ? "sent" : "received";
  const onAir = isOnAir(profile.on_air_since) && profile.on_air_url;

  type PlatformRow = { handle: string | null; platforms: { id: string; name: string; sort: number } | null };
  type FavRow = { position: number; games: { id: number; name: string } | null };
  const platformList = ((platforms.data ?? []) as unknown as PlatformRow[]).filter((p) => p.platforms).sort((a, b) => a.platforms!.sort - b.platforms!.sort);
  const favList = ((favs.data ?? []) as unknown as FavRow[]).filter((f) => f.games).map((f) => f.games!);
  const favIds = new Set(favList.map((g) => g.id));
  type PlayRow = { platform_id: string | null; position?: number | null; games: { id: number; name: string; cover_url: string | null } | null };
  // Player's own order first (Reorder Rotation), new games (position 0) after, in the order added.
  const playRows = ((plays.data ?? []) as unknown as PlayRow[])
    .filter((p) => p.games)
    .sort((a, b) => (a.position || 1e6) - (b.position || 1e6));
  // Where this player plays each game (0012): every game on the shelf carries a platform tag.
  const platOf = new Map(playRows.map((p) => [p.games!.id, p.platform_id]));
  const coverOf = new Map(playRows.map((p) => [p.games!.id, p.games!.cover_url]));
  const playList = playRows.map((p) => p.games!).filter((g) => !favIds.has(g.id));
  const loadout = await loadoutP;
  const nameLook = nameStyle(loadout.name_color);
  const postViews = await hydratePosts(supabase, (posts.data ?? []) as FeedPost[], me);
  const score = await scoreOrProvisional(supabase, scores, profile.id);
  const ranked = [...scores.entries()].sort((a, b) => b[1].score - a[1].score);
  const rank = ranked.findIndex(([id]) => id === profile.id) + 1 || null;
  const typeLabel = score?.player_type === "skilled" ? "Skilled" : score?.player_type === "persistent" ? "Persistent" : null;
  // Main game from Player Setup (0010) first, then the old fallbacks.
  const mainId = (profile as { main_game_id?: number | null }).main_game_id;
  const mainEntry = [...favList, ...playList].find((g) => g.id === mainId) ?? favList[0] ?? playList[0] ?? null;
  const mainName = mainEntry?.name ?? null;
  const mainPlatform = mainEntry ? (platOf.get(mainEntry.id) ?? null) : null;
  // Banner art still needs a seed; the "Main" chip only ever names a real game.
  const mainGame = mainName ?? profile.username;

  const ids = (myPostIds.data ?? []).map((p) => p.id);
  const { data: likeRows } = ids.length ? await supabase.from("post_likes").select("created_at").in("post_id", ids).neq("profile_id", profile.id) : { data: [] };
  const ggSeries = perDay((likeRows ?? []).map((l) => l.created_at));

  const action = isMe ? (
    <div className="grid grid-cols-2 gap-2 whitespace-nowrap sm:flex sm:flex-wrap">
      <Link href="/settings" className="press inline-flex h-11 items-center justify-center rounded-full bg-frost/10 px-6 font-display text-sm font-black tracking-[0.1em] uppercase ring-1 ring-frost/20 backdrop-blur-md hover:bg-frost/15">
        Edit card
      </Link>
      {/* ON AIR was only reachable from the + sheet: give it a home on the player's own card. */}
      <Link href="/onair" className="press inline-flex h-11 items-center justify-center gap-2 rounded-full px-5 font-display text-sm font-black tracking-[0.1em] uppercase ring-1 ring-pink/50 hover:bg-pink/10">
        <span aria-hidden className="size-2 rounded-full bg-pink" />
        {onAir ? "On air" : "Go on air"}
      </Link>
      <ProfileShare
        path={`/u/${profile.username}`}
        draft={{
          display: profile.display_name,
          token: profile.username,
          tokenOk: true,
          typing: false,
          avatar: profile.avatar_url,
          seed: profile.id,
          main: mainName,
          rank: score ? { kind: "score", score: score.score, percentile: score.percentile, type: score.player_type, provisional: Boolean(score.provisional) } : { kind: "sealed" },
          frame: loadout.frame,
        }}
      />
    </div>
  ) : me && iBlocked ? (
    <div className="flex flex-wrap items-center gap-3">
      <span className="text-sm text-muted">You blocked this player.</span>
      <BlockButton targetId={profile.id} username={profile.username} blocked />
    </div>
  ) : me ? (
    <div className="flex flex-wrap gap-2 [&>*]:flex-1 sm:[&>*]:flex-none">
      <FollowButton targetId={profile.id} following={Boolean(iFollow.data)} followsMe={Boolean(followsMe.data)} />
      <AllyButton targetId={profile.id} state={allyState} />
      <ReportButton type="profile" id={profile.id} variant="pill" />
      <BlockButton targetId={profile.id} username={profile.username} blocked={false} />
    </div>
  ) : null;
  const steamLinked = Boolean(profile.steam_id64);

  const contentTabs = (
    <>
      <div className="mb-4 inline-flex gap-1 rounded-full bg-void/50 p-1.5 ring-1 ring-frost/10 backdrop-blur-xl" role="tablist">
        {(["posts", "gps"] as const).map((t) => (
          <Link
            key={t}
            href={t === "posts" ? `/u/${profile.username}${official ? "?tab=posts" : ""}` : `/u/${profile.username}?tab=gps`}
            transitionTypes={["tab"]}
            role="tab"
            aria-selected={tab === t}
            className={`press rounded-full px-5 py-2 font-display text-sm font-black tracking-[0.1em] uppercase ${tab === t ? "bg-frost text-void" : "text-muted hover:text-frost"}`}
          >
            {t === "posts" ? "Posts" : "GP's"}
          </Link>
        ))}
      </div>
      <ViewTransition key={tab} name="profile-content" enter={{ tab: "tab-swap", default: "none" }} exit={{ tab: "tab-swap", default: "none" }} share={{ tab: "tab-swap", default: "none" }} default="none">
        <div>
          {postViews.length === 0 ? (
            tab === "gps" ? (
              isMe ? (
                <EmptyState icon="gp" title="No GP's yet." body="Clips up to 60 seconds. Show your best play." action={{ href: "/create?type=gp", label: "Post a GP" }} />
              ) : (
                <EmptyState icon="gp" title="No GP's yet." body={`${profile.display_name} hasn't posted a clip yet.`} action={{ href: "/gps", label: "Watch GP's" }} />
              )
            ) : isMe ? (
              <EmptyState icon="post" title="No posts yet." body="Your first post starts your gg count. 25 gg drops a cosmetic." action={{ href: "/create?type=post", label: "Write a post" }} />
            ) : (
              <EmptyState icon="post" title="No posts yet." body={`${profile.display_name} hasn't posted yet.`} action={{ href: "/feed", label: "Browse the feed" }} />
            )
          ) : tab === "gps" ? (
            <ul className="grid grid-cols-3 gap-2">
              {postViews.map((g, i) => (
                <li key={g.id} className="reveal" style={{ ["--i" as string]: i }}>
                  <Link href={`/post/${g.id}`} className="group relative block aspect-[9/16] overflow-hidden rounded-2xl bg-surface">
                    {(g.thumbnail_url || g.media_type === "image") && (
                      <Image
                        src={(g.thumbnail_url ?? g.media_url)!}
                        alt=""
                        fill
                        sizes="(min-width: 1152px) 260px, (min-width: 1024px) 22vw, 33vw"
                        loading={i < 6 ? "eager" : "lazy"}
                        unoptimized={unoptimized((g.thumbnail_url ?? g.media_url)!)}
                        className="object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    )}
                    <span className="absolute inset-0 bg-gradient-to-t from-void/80 via-transparent" />
                    <span className="num absolute bottom-2 left-2.5 text-xs">▶ {compact(g.view_count)}</span>
                    <span className="num absolute right-2.5 bottom-2 text-xs text-pink">gg {compact(g.like_count)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="space-y-3">
              {postViews.map((p, i) => (
                <PostCard key={p.id} post={p} myId={me} index={i} />
              ))}
            </div>
          )}
        </div>
      </ViewTransition>
    </>
  );

  if (official) {
    const pub = await getPublicStats(supabase);
    const gpCount = await supabase.from("posts").select("id", { count: "exact", head: true }).eq("author_id", profile.id).eq("kind", "gp").eq("status", "visible");
    const postCount = await supabase.from("posts").select("id", { count: "exact", head: true }).eq("author_id", profile.id).eq("kind", "post").eq("status", "visible");
    return (
      <OfficialProfile
        profile={profile}
        me={me}
        isMe={isMe}
        following={Boolean(iFollow.data)}
        followsMe={Boolean(followsMe.data)}
        stats={{ followers: followers.count ?? 0, gps: gpCount.count ?? 0, posts: postCount.count ?? 0, gg: drop.total }}
        ticker={[
          ...(pub.topScore != null ? [{ k: "Top score", v: String(pub.topScore), hot: true }] : []),
          ...(pub.ranked >= COUNTER_FLOOR ? [{ k: "Ranked players", v: String(pub.ranked) }] : []),
          ...(pub.games >= COUNTER_FLOOR ? [{ k: "Games", v: String(pub.games) }] : []),
          { k: "Next drop", v: "every 25 gg" },
          { k: "Legendary", v: "1 in 100" },
          { k: "Season", v: "1" },
        ]}
      >
        {contentTabs}
      </OfficialProfile>
    );
  }

  return (
    <div className="mx-auto max-w-6xl">
      {/* Cinematic banner */}
      <section className="relative -mx-4 -mt-6 h-56 overflow-hidden sm:mx-0 sm:mt-0 sm:h-80 sm:rounded-[32px]">
        <GameArt name={mainGame} cover={mainEntry ? coverOf.get(mainEntry.id) : null} label={false} className="absolute inset-0 size-full scale-110 opacity-90" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_20%,rgb(8_7_15/.65)_70%,#08070f)]" />
        <div className="absolute inset-0 bg-[radial-gradient(60%_80%_at_85%_10%,rgb(255_46_136/.25),transparent_70%)]" />
        <BackgroundLayer bg={loadout.background} className="opacity-60 mix-blend-screen" />
        <EffectLayer effect={loadout.effect} />
        {mainName ? (
          <div className="absolute top-4 left-4 flex items-center gap-2 rounded-full bg-void/50 px-3 py-1.5 backdrop-blur-md sm:top-6 sm:left-6">
            <span className="live-dot size-1.5 rounded-full bg-cyan" />
            <span className="font-mono text-[10px] tracking-[0.2em] text-frost/85 uppercase">Main · {mainName}</span>
            {mainPlatform && <PlatformChip id={mainPlatform} />}
          </div>
        ) : (
          isMe && (
            <Link
              href={`/setup?step=games&next=/u/${profile.username}`}
              className="absolute top-4 left-4 flex items-center gap-2 rounded-full bg-void/50 px-3 py-1.5 font-mono text-[10px] tracking-[0.2em] text-frost/85 uppercase ring-1 ring-cyan/40 backdrop-blur-md hover:text-frost sm:top-6 sm:left-6"
            >
              <span className="size-1.5 rounded-full bg-cyan" />
              Pick your main →
            </Link>
          )
        )}
      </section>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">
          {/* Identity */}
          <section className="relative -mt-12 flex flex-wrap items-end gap-x-5 gap-y-4 px-1 sm:-mt-20 sm:px-6">
            <div className="relative">
              {/* Same name as the tapped feed avatar: it morphs into this slot. */}
              <ViewTransition name={`avatar-${profile.username}`} share="morph" default="none">
                <span className="block rounded-full">
                  <Frame frame={loadout.frame}>
                    <Avatar profile={profile} size="2xl" ring={loadout.frame ? undefined : "story"} />
                  </Frame>
                </span>
              </ViewTransition>
              {onAir && <span className="onair-tag absolute -bottom-1 left-1/2 -translate-x-1/2">On air</span>}
            </div>
            <div className="min-w-0 flex-1 pb-2 sm:basis-[22rem]">
              <div className="flex min-w-0 items-center gap-3">
                {isMe && !official ? (
                  <EditInPlace field="display_name" value={profile.display_name}>
                    <h1 className={`type-poster line-clamp-2 min-w-0 text-4xl [overflow-wrap:anywhere] sm:text-6xl lg:text-7xl ${nameLook.className}`} style={nameLook.style} dir="auto">
                      {profile.display_name}
                    </h1>
                  </EditInPlace>
                ) : (
                  <h1 className={`type-poster line-clamp-2 min-w-0 text-4xl [overflow-wrap:anywhere] sm:text-6xl lg:text-7xl ${nameLook.className}`} style={nameLook.style} dir="auto">
                    {profile.display_name}
                  </h1>
                )}
                <Badge badge={loadout.badge} size={34} />
                {profile.is_verified && <VerifiedBadge className="scale-125" />}
              </div>
              <p className="mt-2 font-mono text-sm text-muted">
                @{profile.username}
                {rank && <span className="ml-3 text-frost">Rank #{rank}</span>}
              </p>
            </div>
            <div className="w-full sm:w-auto sm:pb-3 [&>*]:w-full sm:[&>*]:w-auto">{action}</div>
          </section>
          {(me && !isMe) || profile.is_verified ? (
            <div className="px-1 sm:px-6">
              {me && !isMe && <SocialTip />}
              {profile.is_verified && <ProTip />}
            </div>
          ) : null}

          {isMe && (
            <div className="mt-8">
              <FinishCard supabase={supabase} next={`/u/${profile.username}`} />
            </div>
          )}

          {onAir && (
            <div className="mt-8">
              <OnAirPlayer url={profile.on_air_url!} title={profile.on_air_title ?? null} since={profile.on_air_since!} />
            </div>
          )}

          {isMe ? (
            <div className="mt-5 max-w-prose px-1 sm:px-6">
              <EditInPlace field="bio" value={profile.bio ?? ""} emptyLabel="+ Add a bio">
                <p className="text-[16px] leading-relaxed whitespace-pre-wrap text-frost/90" dir="auto">
                  {profile.bio}
                </p>
              </EditInPlace>
            </div>
          ) : (
            profile.bio && (
              <p className="mt-5 max-w-prose px-1 text-[16px] leading-relaxed whitespace-pre-wrap text-frost/90 sm:px-6" dir="auto">
                {profile.bio}
              </p>
            )
          )}

          {/* Score + stats */}
          <section className="mt-8 grid gap-3 sm:grid-cols-[auto_1fr]">
            <div data-spot className="glass grid place-items-center rounded-[28px] p-5">
              <ScoreRing score={score?.score ?? null} percentile={score?.percentile ?? null}>
                <p className="font-mono text-[10px] tracking-[0.24em] text-muted">GG SCORE</p>
                {/* GG Pink: the hero number on this screen */}
                {score ? <CountUp value={Math.round(score.score)} className="num glow-pink block text-7xl leading-none tracking-tighter text-pink" /> : <Unranked variant="ring" mine={isMe} steamLinked={steamLinked} />}
                {score?.percentile != null && <p className="num mt-1 text-xs text-cyan">TOP {(100 - score.percentile).toFixed(1)}%</p>}
                {score?.provisional && <p className="mt-1 font-mono text-[10px] font-bold tracking-[0.2em] text-cyan uppercase">Provisional · beta</p>}
              </ScoreRing>
              {typeLabel && (
                <p className="-mt-3 inline-flex items-center gap-2 rounded-full px-3 py-1 font-mono text-[10px] font-bold tracking-[0.2em] text-cyan uppercase ring-1 ring-cyan/50">
                  <span className="live-dot size-1.5 rounded-full bg-cyan" />
                  {typeLabel} player
                </p>
              )}
              {typeLabel && <PlayerTypeTip />}
              {!score && isMe && (
                <div className="-mt-2">
                  <RankCta steamLinked={steamLinked} />
                </div>
              )}
              {isMe && steamLinked && <SyncChip syncedAt={(profile as { steam_synced_at?: string | null }).steam_synced_at ?? null} />}
              {score?.provisional && isMe && !steamLinked && (
                <Link href="/settings#steam-h" className="text-xs font-bold text-cyan underline-offset-4 hover:underline">
                  Link Steam for a measured score
                </Link>
              )}
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div data-spot className="glass col-span-3 flex items-end justify-between gap-4 rounded-[28px] p-5">
                <div>
                  <p className="eyebrow">gg received</p>
                  <CountUp value={drop.total} className="num mt-2 block text-5xl leading-none" />
                  <p className="mt-2 text-xs text-muted">last 14 days</p>
                </div>
                {drop.total > 0 || !isMe ? (
                  <Sparkline data={ggSeries} className="h-16 w-1/2" />
                ) : (
                  <Link href="/create?type=post" className="max-w-[55%] text-right text-sm text-frost/85 hover:text-frost">
                    Post a clip or a take. Every gg you get counts toward your next drop. <span className="font-bold text-cyan">Post →</span>
                  </Link>
                )}
              </div>
              {[
                { label: "Scouts", value: followers.count ?? 0 },
                { label: "Scouting", value: following.count ?? 0 },
                { label: "Allies", value: allyCount.count ?? 0 },
              ].map((s) => (
                <div key={s.label} data-spot className="glass min-w-0 rounded-[28px] p-4 sm:p-5">
                  <p className="eyebrow">{s.label}</p>
                  <CountUp value={s.value} className={`num mt-2 block text-3xl leading-none sm:text-4xl ${s.label === "Allies" ? "text-cyan" : ""}`} />
                </div>
              ))}
            </div>
          </section>

          <SkillBreakdown games={gameScores} persistence={overallDetail?.persistence ?? null} isMe={isMe} />
          {isMe && <NextGamePick picks={picks} />}

          {isMe && (
            <section data-spot className="glass mt-3 flex items-center gap-4 rounded-[28px] px-5 py-4">
              <span className="eyebrow shrink-0">Next drop</span>
              <div className="flex flex-1 gap-1" aria-hidden>
                {Array.from({ length: drop.per }, (_, i) => (
                  <span key={i} className="h-2 flex-1 rounded-full" style={i < drop.into ? { background: `hsl(${330 - (i / drop.per) * 140} 95% 62%)` } : { background: "rgb(44 37 80 / .8)" }} />
                ))}
              </div>
              <span className="num shrink-0 text-sm">
                {drop.into}
                <span className="text-muted">/{drop.per}</span>
              </span>
              <Link href="/locker" className="eyebrow shrink-0 hover:text-frost">
                Locker →
              </Link>
            </section>
          )}
          {isMe && <DropTip into={drop.into} per={drop.per} />}

          {/* Rotation shelf */}
          <section className="mt-12">
            <div className="flex items-end justify-between">
              <div>
                <p className="eyebrow">The shelf</p>
                <h2 className="type-poster mt-1 text-5xl">Rotation</h2>
              </div>
              {isMe && (
                <span className="flex items-center gap-4">
                  <RotationReorder games={playRows.map((p) => ({ id: p.games!.id, name: p.games!.name }))} />
                  <Link href="/settings" className="eyebrow hover:text-frost">
                    Edit →
                  </Link>
                </span>
              )}
            </div>
            {typeLabel || platformList.length || favList.length || playList.length ? (
              <div className="relative mt-5">
                <ul tabIndex={0} aria-label="Rotation shelf" className="no-scrollbar -mx-4 flex gap-4 overflow-x-auto rounded-2xl px-4 pt-2 pb-6 focus-visible:outline-2 focus-visible:outline-cyan sm:mx-0 sm:flex-wrap sm:px-2">
                  {typeLabel && <BottleCap tone="type" mark={typeLabel === "Skilled" ? "SK" : "PS"} label={typeLabel} sub="player type" />}
                  {platformList.map((p) => (
                    <BottleCap key={p.platforms!.id} tone="platform" mark={monogram(p.platforms!.name)} label={p.platforms!.name} sub={p.handle ?? undefined} />
                  ))}
                  {favList.map((g) => (
                    <BottleCap key={g.id} mark={monogram(g.name)} label={g.name} sub="main" game={g.name} cover={coverOf.get(g.id)} platform={platOf.get(g.id)} />
                  ))}
                  {playList.map((g) => (
                    <BottleCap key={g.id} mark={monogram(g.name)} label={g.name} game={g.name} cover={coverOf.get(g.id)} platform={platOf.get(g.id)} />
                  ))}
                </ul>
                {/* the shelf itself */}
                <div aria-hidden className="h-3 rounded-full bg-[linear-gradient(180deg,rgb(176_123_255/.35),rgb(44_37_80/.6))] shadow-[0_12px_30px_-6px_rgb(139_61_255/.6)]" />
              </div>
            ) : (
              <p className="mt-3 text-sm text-muted">
                {isMe ? (
                  <>
                    Empty shelf.{" "}
                    <Link href="/settings" className="text-frost underline underline-offset-4">
                      Add your games and platforms
                    </Link>
                  </>
                ) : (
                  "Nothing on the shelf yet."
                )}
              </p>
            )}
          </section>

          <section className="mt-12">{contentTabs}</section>
        </div>

        <div className="hidden pt-10 lg:block">
          <div className="sticky top-24">
            <PlayerCard profile={profile} score={score?.score ?? null} percentile={score?.percentile ?? null} rank={rank} type={score?.player_type ?? null} gg={drop.total} loadout={loadout} mine={isMe} steamLinked={steamLinked} provisional={score?.provisional} />
            <p className="mt-8 text-center font-mono text-[10px] tracking-[0.2em] text-muted uppercase">Move your cursor over the card</p>
          </div>
        </div>
      </div>
    </div>
  );
}
