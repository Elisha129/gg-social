import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CosmeticSwatch, RarityTag } from "@/components/Cosmetics";
import { EmptyState } from "@/components/EmptyState";
import { PageTitle } from "@/components/PageTitle";
import { DropTip } from "@/components/Tips";
import {
  COSMETIC_COLUMNS,
  RARITY_NAMES,
  RARITY_ODDS,
  RARITY_ORDER,
  SLOTS,
  type Cosmetic,
  type Loadout,
  type Slot,
} from "@/lib/cosmetics";
import { getDropProgress, getScores, scoreOrProvisional } from "@/lib/data";
import { createClient, getUserId } from "@/lib/supabase/server";
import type { ProfileLite } from "@/lib/types";
import { DropReveal } from "./DropReveal";
import { EquipButton } from "./LockerButtons";
import { TryOnButton, TryOnCard, TryOnProvider } from "./TryOn";

export const metadata: Metadata = { title: "Locker" };

type Owned = { cosmetic_id: number; unlocked_at: string; seen: boolean; source: string | null };

export default async function LockerPage({ searchParams }: PageProps<"/locker">) {
  const me = await getUserId();
  if (!me) redirect("/login?next=/locker");
  const sp = await searchParams;
  const filter = SLOTS.some((s) => s.id === sp.slot) ? (sp.slot as Slot) : null;
  const supabase = await createClient();

  const [{ data: profile }, catalogue, owned, loadoutRows, drop, scores] = await Promise.all([
    supabase.from("profiles").select("id, username, display_name, avatar_url, is_verified, steam_id64").eq("id", me).maybeSingle<ProfileLite & { steam_id64: string | null }>(),
    supabase.from("cosmetics").select(`${COSMETIC_COLUMNS}, active`).order("id"),
    supabase.from("player_cosmetics").select("cosmetic_id, unlocked_at, seen, source").eq("profile_id", me).order("unlocked_at"),
    supabase.from("profile_loadout").select("slot, cosmetic_id").eq("profile_id", me),
    getDropProgress(supabase, me),
    getScores(supabase),
  ]);
  if (!profile) redirect("/login");

  const ownedRows = (owned.data ?? []) as Owned[];
  const ownedIds = new Set(ownedRows.map((o) => o.cosmetic_id));
  // The Welcome Cap from Player Setup is a one-time reward, not a drop: label it apart (product proposal section 11).
  const setupIds = new Set(ownedRows.filter((o) => o.source === "setup").map((o) => o.cosmetic_id));
  // Retired items stay visible only to players who own them.
  const items = ((catalogue.data ?? []) as (Cosmetic & { active: boolean })[]).filter((c) => c.active || ownedIds.has(c.id));
  const byId = new Map<number, Cosmetic>(items.map((c) => [c.id, c]));
  const equippedIds = new Set((loadoutRows.data ?? []).map((r) => r.cosmetic_id as number));
  const loadout: Loadout = {};
  for (const r of loadoutRows.data ?? []) {
    const c = byId.get(r.cosmetic_id as number);
    if (c) loadout[c.slot] = c;
  }
  const unseen = ownedRows.filter((o) => !o.seen).map((o) => byId.get(o.cosmetic_id)).filter((c): c is Cosmetic => Boolean(c));
  const score = await scoreOrProvisional(supabase, scores, me);
  const ranked = [...scores.entries()].sort((a, b) => b[1].score - a[1].score);
  const rank = ranked.findIndex(([id]) => id === me) + 1 || null;
  const rarityRank = (c: Cosmetic) => RARITY_ORDER.indexOf(c.rarity_id);
  const ownedCount = items.filter((c) => ownedIds.has(c.id)).length;

  return (
    <div className="mx-auto max-w-6xl">
      <DropReveal drops={unseen} />

      <section className="reveal">
        <PageTitle eyebrow="Drops · cosmetics">Locker</PageTitle>
        <p className="mt-2 max-w-prose text-sm text-muted sm:mt-3 sm:text-base">
          Every {drop.per} gg you receive from other players drops a random cosmetic. Equip one per slot; it shows on your profile and player card.
        </p>
      </section>

      <TryOnProvider>
      <div className="mt-5 grid gap-10 sm:mt-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-10">
          {/* Progress to the next drop */}
          <section data-spot className="glass rounded-[28px] p-5 sm:p-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="eyebrow">Next drop</p>
                <p className="mt-2">
                  <span className="num text-5xl leading-none">{drop.left}</span>
                  <span className="ml-2 text-muted">gg to go</span>
                </p>
                <DropTip into={drop.into} per={drop.per} />
              </div>
              <div className="text-right">
                <p className="eyebrow">Collected</p>
                <p className="num mt-2 text-2xl">
                  {ownedCount}
                  <span className="text-muted">/{items.length}</span>
                </p>
              </div>
            </div>
            <div
              className="mt-5 flex gap-1"
              role="progressbar"
              aria-label="Progress to the next drop"
              aria-valuemin={0}
              aria-valuemax={drop.per}
              aria-valuenow={drop.into}
            >
              {Array.from({ length: drop.per }, (_, i) => (
                <span
                  key={i}
                  className="h-2.5 flex-1 rounded-full"
                  style={i < drop.into ? { background: `hsl(${330 - (i / drop.per) * 140} 95% 62%)` } : { background: "rgb(44 37 80 / .8)" }}
                />
              ))}
            </div>
            <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
              <span>
                <span className="num text-frost">{drop.total}</span> gg counted
              </span>
              <span>Your own gg and repeat gg don&apos;t count.</span>
              <span>
                Odds:{" "}
                {RARITY_ORDER.slice()
                  .reverse()
                  .map((r) => `${RARITY_NAMES[r]} ${RARITY_ODDS[r]}%`)
                  .join(" · ")}
              </span>
            </p>
          </section>

          {ownedCount === 0 && items.length > 0 && (
            <EmptyState
              compact
              icon="drop"
              title="No drops yet."
              body={`Every ${drop.per} gg other players give your posts drops a random cosmetic. Post to start earning.`}
              action={{ href: "/create?type=post", label: "Write a post" }}
            />
          )}

          {/* Slot filter */}
          <nav aria-label="Slots" className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            {[{ id: null, label: "All" }, ...SLOTS].map((s) => {
              const on = filter === s.id;
              return (
                <Link
                  key={s.label}
                  href={s.id ? `/locker?slot=${s.id}` : "/locker"}
                  aria-current={on ? "page" : undefined}
                  className={`press shrink-0 rounded-full px-4 py-2 font-display text-sm font-black tracking-[0.1em] uppercase ${on ? "bg-frost text-void" : "text-muted ring-1 ring-frost/10 hover:text-frost"}`}
                >
                  {s.label}
                </Link>
              );
            })}
          </nav>

          {items.length === 0 ? (
            <EmptyState icon="drop" title="The locker is being stocked." body="Cosmetics aren't set up yet. Check back soon." action={{ href: "/feed", label: "Back to feed" }} />
          ) : (
            SLOTS.filter((s) => !filter || s.id === filter).map((slot) => {
              const list = items
                .filter((c) => c.slot === slot.id)
                .sort((a, b) => Number(ownedIds.has(b.id)) - Number(ownedIds.has(a.id)) || rarityRank(a) - rarityRank(b) || a.name.localeCompare(b.name));
              const have = list.filter((c) => ownedIds.has(c.id)).length;
              return (
                <section key={slot.id} aria-labelledby={`slot-${slot.id}`}>
                  <div className="flex items-end justify-between gap-4">
                    <div>
                      <h2 id={`slot-${slot.id}`} className="type-title text-3xl">
                        {slot.label}
                      </h2>
                      <p className="text-xs text-muted">{slot.hint}</p>
                    </div>
                    <span className="num text-sm text-muted">
                      <span className="text-frost">{have}</span>/{list.length}
                    </span>
                  </div>
                  <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                    {list.map((c) => {
                      const has = ownedIds.has(c.id);
                      const on = equippedIds.has(c.id);
                      return (
                        <li
                          key={c.id}
                          data-spot
                          className={`glass flex flex-col gap-3 rounded-[24px] p-3 ${on ? "ring-2 ring-cyan/70" : ""}`}
                        >
                          <div className={has ? "" : "opacity-35 grayscale"}>
                            <CosmeticSwatch item={c} sample={profile.display_name.charAt(0).toUpperCase() || "G"} />
                          </div>
                          <div className="min-w-0 px-1">
                            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <RarityTag rarity={c.rarity_id} />
                              {setupIds.has(c.id) && (
                                <span className="rounded-full bg-cyan/10 px-2 py-0.5 font-mono text-[9px] font-bold tracking-[0.16em] text-cyan uppercase ring-1 ring-cyan/40">
                                  Setup reward
                                </span>
                              )}
                            </span>
                            <p className="mt-1 truncate font-bold">{c.name}</p>
                          </div>
                          {!on && <TryOnButton item={c} locked={!has} />}
                          {has ? (
                            <EquipButton id={c.id} slot={c.slot} equipped={on} name={c.name} />
                          ) : (
                            <p className="flex h-9 items-center justify-center gap-1.5 rounded-full font-mono text-[11px] tracking-[0.14em] text-muted uppercase ring-1 ring-line">
                              <svg viewBox="0 0 24 24" className="size-3.5" aria-hidden>
                                <path d="M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z" fill="none" stroke="currentColor" strokeWidth="2" />
                              </svg>
                              Locked
                            </p>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })
          )}
        </div>

        <aside className="lg:pt-0">
          <div className="sticky top-24">
            <p className="eyebrow mb-4">Your loadout</p>
            <TryOnCard
              profile={profile}
              score={score?.score ?? null}
              percentile={score?.percentile ?? null}
              rank={rank}
              type={score?.player_type ?? null}
              gg={drop.total}
              loadout={loadout}
              mine
              steamLinked={Boolean(profile.steam_id64)}
              provisional={score?.provisional}
            />
            <ul className="mt-8 space-y-1.5 text-sm">
              {SLOTS.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 border-b border-line/60 pb-1.5">
                  <span className="text-muted">{s.label}</span>
                  {loadout[s.id] ? <span className="truncate font-bold">{loadout[s.id]!.name}</span> : <span className="font-mono text-[11px] tracking-[0.14em] text-muted uppercase">Empty slot</span>}
                </li>
              ))}
            </ul>
            <Link href={`/u/${profile.username}`} className="eyebrow mt-4 inline-block hover:text-frost">
              View profile →
            </Link>
          </div>
        </aside>
      </div>
      </TryOnProvider>
    </div>
  );
}
