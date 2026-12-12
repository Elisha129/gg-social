import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Avatar } from "@/components/Avatar";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { EmptyState } from "@/components/EmptyState";
import { PageTitle } from "@/components/PageTitle";
import { DropTip } from "@/components/Tips";
import { FollowButton } from "@/components/FollowButton";
import { MarkPingsSeen } from "@/components/MarkPingsSeen";
import { acceptAlly, declineAlly } from "@/app/actions";
import { getDropProgress, getPings, PROFILE_LITE, splitPings, type Ping } from "@/lib/data";
import type { ProfileLite } from "@/lib/types";
import { ago } from "@/lib/format";
import { createClient, getUserId } from "@/lib/supabase/server";
import { PingReply } from "./PingReply";

export const metadata: Metadata = { title: "Pings" };

const VERB: Record<Ping["kind"], string> = { gg: "gave you gg", reply: "replied", mention: "mentioned you", follow: "scouted you", ally: "is now your ally" };

type Row = Ping & { others: Ping["who"][] };

/**
 * Grouped pings: every gg on the same post is one row ("Kite +4 gave you gg"), so are replies on
 * the same post, and scouts you already scout back. Scouts that still need a "Scout back" stay
 * one per row, so the button is right there.
 */
function fold(items: Ping[], needsAction: (p: Ping) => boolean): Row[] {
  const out: Row[] = [];
  const groups = new Map<string, Row>();
  for (const p of items) {
    const key =
      (p.kind === "gg" || p.kind === "reply") && p.postId != null ? `${p.kind}:${p.postId}` : p.kind === "follow" && !needsAction(p) ? "follow" : null;
    if (key) {
      const row = groups.get(key);
      if (row) {
        if (!row.others.some((o) => o?.id === p.who?.id) && row.who?.id !== p.who?.id) row.others.push(p.who);
        continue;
      }
      const fresh = { ...p, others: [] };
      groups.set(key, fresh);
      out.push(fresh);
    } else out.push({ ...p, others: [] });
  }
  return out;
}

const TABS = [
  { key: "all", label: "All" },
  { key: "replies", label: "Replies" },
  { key: "gg", label: "gg" },
  { key: "social", label: "Scouts & allies" },
] as const;
type Tab = (typeof TABS)[number]["key"];
const inTab = (tab: Tab) => (p: Ping) =>
  tab === "all" || (tab === "replies" && (p.kind === "reply" || p.kind === "mention")) || (tab === "gg" && p.kind === "gg") || (tab === "social" && (p.kind === "follow" || p.kind === "ally"));

/** Pings: calm, dense rows. Drop progress pinned on top; today vs earlier. */
export default async function PingsPage({ searchParams }: PageProps<"/pings">) {
  const tabParam = (await searchParams).tab;
  const tab: Tab = TABS.some((t) => t.key === tabParam) ? (tabParam as Tab) : "all";
  const me = await getUserId();
  if (!me) redirect("/login");
  const supabase = await createClient();
  const [pings, drop, { data: asks }, { data: priv }] = await Promise.all([
    getPings(supabase, me, 60),
    getDropProgress(supabase, me),
    supabase.from("allies").select("requester_id, created_at").eq("addressee_id", me).eq("status", "pending").order("created_at", { ascending: false }).limit(30),
    supabase.from("profile_private").select("pings_seen_at").eq("profile_id", me).maybeSingle(),
  ]);
  // Pings newer than the last visit get an unread dot (0014); this visit then marks them seen.
  const seenAt = priv?.pings_seen_at ? new Date(priv.pings_seen_at as string).getTime() : 0;
  const unread = (at: string) => new Date(at).getTime() > seenAt;
  const askIds = (asks ?? []).map((a) => a.requester_id as string);
  const { data: askers } = askIds.length ? await supabase.from("profiles").select(PROFILE_LITE).in("id", askIds) : { data: [] };
  const askerMap = new Map(((askers ?? []) as ProfileLite[]).map((p) => [p.id, p]));
  const requests = (asks ?? []).map((a) => ({ at: a.created_at as string, who: askerMap.get(a.requester_id as string) })).filter((r) => r.who);
  const counts = Object.fromEntries(TABS.map((t) => [t.key, pings.filter((p) => unread(p.at) && inTab(t.key)(p)).length])) as Record<Tab, number>;
  const { today, earlier } = splitPings(pings.filter(inTab(tab)));
  // Who I already follow among the people who followed me: the rest get a "Follow back" right in the row.
  const followerIds = [...new Set(pings.filter((p) => p.kind === "follow" && p.who).map((p) => p.who!.id))];
  const { data: back } = followerIds.length
    ? await supabase.from("follows").select("following_id").eq("follower_id", me).in("following_id", followerIds)
    : { data: [] };
  const followingBack = new Set((back ?? []).map((r) => r.following_id as string));
  const needsBack = (p: Ping) => p.kind === "follow" && p.who != null && !followingBack.has(p.who.id);
  const groups = [
    { title: "Today", items: fold(today, needsBack) },
    { title: "Earlier", items: fold(earlier, needsBack) },
  ].filter((g) => g.items.length);

  return (
    <div className="mx-auto max-w-2xl">
      <MarkPingsSeen />
      <PageTitle eyebrow="What happened while you played">
        Pings<span className="text-holo">.</span>
      </PageTitle>

      <section className="relative mt-4 overflow-hidden rounded-[28px] p-5 sm:mt-6 sm:p-6 ring-1 ring-frost/15" style={{ background: "linear-gradient(135deg, rgb(255 46 136 / .22), rgb(139 61 255 / .22) 50%, rgb(25 230 255 / .14))" }}>
        <div aria-hidden className="pointer-events-none absolute inset-0 opacity-30 mix-blend-color-dodge [background:repeating-linear-gradient(115deg,rgb(255_255_255/.08)_0_1px,transparent_1px_6px)]" />
        <div className="relative flex items-center gap-5">
          <div className="relative grid size-24 shrink-0 place-items-center">
            <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden>
              <circle cx="50" cy="50" r="44" fill="none" stroke="rgb(8 7 15 / .5)" strokeWidth="7" />
              <circle cx="50" cy="50" r="44" fill="none" stroke="#ff2e88" strokeWidth="7" strokeLinecap="round" strokeDasharray={`${(drop.into / drop.per) * 276} 276`} style={{ filter: "drop-shadow(0 0 6px #ff2e88)" }} />
            </svg>
            <span className="cap-patch cap-metal grid size-14 place-items-center">
              <span className="grid size-10 place-items-center rounded-full bg-void font-pixel text-lg text-cyan">?</span>
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <p className="type-title text-3xl">Next drop</p>
            <p className="mt-1 text-sm text-frost/80">{drop.left} more gg on your posts unlocks a random cosmetic. 1 in 100 is Legendary.</p>
          </div>
          {/* GG Pink: the one key number on this screen */}
          <span className="num glow-pink hidden text-5xl text-pink sm:block">
            {drop.into}
            <span className="text-xl text-frost/60">/{drop.per}</span>
          </span>
        </div>
      </section>
      <DropTip into={drop.into} per={drop.per} />

      {requests.length > 0 && (
        <section className="mt-8">
          <h2 className="eyebrow mb-2 flex items-center gap-2 text-cyan">
            Ally requests
            <span className="num rounded-full bg-cyan/15 px-1.5 text-[11px] text-cyan ring-1 ring-cyan/40">{requests.length}</span>
          </h2>
          <ul className="space-y-2">
            {requests.map((r) => (
              <li key={r.who!.id} data-spot className="glass flex flex-wrap items-center gap-3 rounded-[20px] p-3.5 ring-1 ring-cyan/25">
                <Link href={`/u/${r.who!.username}`} className="flex min-w-0 flex-1 items-center gap-3">
                  <Avatar profile={r.who!} size="sm" />
                  <span className="min-w-0 text-sm">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate font-bold" dir="auto">{r.who!.display_name}</span>
                      {r.who!.is_verified && <VerifiedBadge />}
                    </span>
                    <span className="block text-muted">wants to be your ally · {ago(r.at)}</span>
                  </span>
                </Link>
                <span className="flex gap-2">
                  <form action={acceptAlly}>
                    <input type="hidden" name="from" value={r.who!.id} />
                    <button className="press rounded-full bg-cyan/15 px-4 py-2 font-display text-[11px] font-black tracking-[0.1em] text-cyan uppercase ring-1 ring-inset ring-cyan/50 hover:bg-cyan/25">Accept</button>
                  </form>
                  <form action={declineAlly}>
                    <input type="hidden" name="from" value={r.who!.id} />
                    <button className="press rounded-full px-4 py-2 font-display text-[11px] font-black tracking-[0.1em] text-muted uppercase hover:text-frost">Decline</button>
                  </form>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <nav aria-label="Ping types" className="no-scrollbar -mx-4 mt-8 flex gap-1 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={t.key === "all" ? "/pings" : `/pings?tab=${t.key}`}
            aria-current={tab === t.key ? "page" : undefined}
            className={`press flex shrink-0 items-center gap-2 rounded-full px-4 py-2 font-display text-sm font-black tracking-[0.1em] uppercase ${tab === t.key ? "bg-frost text-void" : "text-muted ring-1 ring-frost/10 hover:text-frost"}`}
          >
            {t.label}
            {counts[t.key] > 0 && <span className={`num rounded-full px-1.5 text-[11px] ${tab === t.key ? "bg-void/15" : "bg-cyan/15 text-cyan"}`}>{counts[t.key]}</span>}
          </Link>
        ))}
      </nav>

      {groups.length === 0 && tab !== "all" ? (
        <p className="mt-8 text-sm text-muted">Nothing in {TABS.find((t) => t.key === tab)!.label} yet.</p>
      ) : groups.length === 0 && requests.length === 0 ? (
        <EmptyState
          className="mt-8"
          icon="pings"
          title="No pings yet."
          body="Pings arrive when players gg, scout or ALLY you. A GP is the fastest way to get one."
          action={{ href: "/create?type=gp", label: "Post your first GP" }}
        />
      ) : (
        groups.map((g) => (
          <section key={g.title} className="mt-8">
            <h2 className="eyebrow mb-2">{g.title}</h2>
            <ul className="space-y-2">
              {g.items.map((p, i) => {
                const followBack = p.kind === "follow" && p.who != null && !followingBack.has(p.who.id);
                return (
                <li key={i} className="reveal relative" style={{ ["--i" as string]: i }}>
                  <Link href={p.postId ? `/post/${p.postId}` : p.who ? `/u/${p.who.username}` : "#"} data-spot className="glass flex items-start gap-3 rounded-[20px] p-3.5 hover:bg-frost/5">
                    <span className="relative shrink-0">
                      {unread(p.at) && <span aria-label="New" className="absolute top-1/2 -left-2.5 size-2 -translate-y-1/2 rounded-full bg-cyan shadow-[0_0_8px_#19e6ff]" />}
                      <Avatar profile={p.who} size="sm" />
                      {p.others[0] !== undefined && (
                        <span className="absolute -right-2 -bottom-1 rounded-full border-2 border-void">
                          <Avatar profile={p.others[0]} size="xs" />
                        </span>
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 text-sm">
                        <span className="truncate font-bold" dir="auto">{p.who?.display_name ?? "Player"}</span>
                        {p.who?.is_verified && <VerifiedBadge />}
                        {p.others.length > 0 && <span className="num shrink-0 text-xs text-frost">+{p.others.length}</span>}
                        {!followBack && <span className="shrink-0 text-muted">{VERB[p.kind]}</span>}
                      </span>
                      {/* With a Follow back button the row is narrow: verb and time move to a second line so the name stays readable. */}
                      {followBack && (
                        <span className="mt-0.5 block text-sm text-muted">
                          {VERB[p.kind]} · <span className="font-mono text-xs">{ago(p.at)}</span>
                        </span>
                      )}
                      {p.text && (
                        <span className="mt-0.5 block truncate text-sm text-muted" dir="auto">
                          {p.kind === "reply" || p.kind === "mention" ? p.text : `“${p.text}”`}
                        </span>
                      )}
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      {p.kind === "gg" && <span className="grid h-6 place-items-center rounded-full px-2 font-display text-[11px] font-black text-white shadow-[0_0_12px_rgb(255_46_136/.5)] [background:linear-gradient(135deg,#ff2e88,#b07bff)]">gg</span>}
                      {p.kind === "ally" && <span className="grid h-6 place-items-center rounded-full bg-cyan/15 px-2 font-mono text-[10px] font-bold text-cyan ring-1 ring-cyan/40">ALLY</span>}
                      {p.kind === "follow" && !followBack && <span className="grid h-6 place-items-center rounded-full bg-cyan/15 px-2 font-mono text-[10px] font-bold text-cyan ring-1 ring-cyan/40">NEW</span>}
                      {!followBack && <span className="font-mono text-xs text-muted">{ago(p.at)}</span>}
                      {/* Room for the Follow back button, which sits outside the link (no button inside a link). */}
                      {followBack && <span aria-hidden className="w-[7.5rem]" />}
                    </span>
                  </Link>
                  {followBack && (
                    <span className="absolute top-1/2 right-3 -translate-y-1/2">
                      <FollowButton targetId={p.who!.id} following={false} followsMe size="sm" />
                    </span>
                  )}
                  {(p.kind === "reply" || p.kind === "mention") && p.postId != null && p.others.length === 0 && <PingReply postId={p.postId} to={p.who?.display_name ?? "player"} />}
                </li>
                );
              })}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
