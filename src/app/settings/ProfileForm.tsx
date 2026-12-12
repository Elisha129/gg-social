"use client";

import { FormError } from "@/components/ux/FormError";
import Link from "next/link";
import { useActionState, useState } from "react";
import { updateProfile, type FormState } from "@/app/actions";
import { Avatar } from "@/components/Avatar";
import { PlayerCard } from "@/components/PlayerCard";
import { SubmitButton } from "@/components/SubmitButton";
import type { Loadout } from "@/lib/cosmetics";
import type { Game, Platform, Profile } from "@/lib/types";

/** What the live card preview needs besides the fields being edited. */
export type CardStats = {
  score: number | null;
  provisional?: boolean;
  percentile: number | null;
  rank: number | null;
  type: "skilled" | "persistent" | null;
  gg: number;
  loadout: Loadout;
};

const SECTION = "glass space-y-4 rounded-[28px] p-5 sm:p-6";
const LABEL = "font-mono text-[11px] font-bold tracking-[0.15em] text-muted uppercase";
const pill = (on: boolean, disabled = false) =>
  `press inline-flex cursor-pointer select-none items-center rounded-full px-3.5 py-1.5 text-sm ring-1 transition-colors ${
    on ? "bg-cyan/15 text-cyan ring-cyan/50" : "bg-frost/[.04] text-frost/85 ring-frost/12 hover:bg-frost/10"
  } ${disabled ? "cursor-not-allowed opacity-40" : ""} has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-cyan`;

const MAX_GAMES = 5;

export function ProfileForm({
  profile,
  platforms,
  games,
  myPlatforms,
  myGames,
  played,
  gpGames,
  usernameNextChange,
  tokenClaimed = true,
  card,
  children,
}: {
  profile: Profile;
  platforms: Platform[];
  games: Game[];
  myPlatforms: Record<string, string>;
  myGames: number[];
  played: number[];
  gpGames: number[];
  usernameNextChange: string | null;
  /** False until the one free claim in Player Setup is used (0010). */
  tokenClaimed?: boolean;
  card: CardStats;
  /** Panels with their own forms (Steam, PRO), rendered under this form, never inside it. */
  children?: React.ReactNode;
}) {
  const [state, action] = useActionState(updateProfile, {} as FormState);
  const [picked, setPicked] = useState<string[]>(Object.keys(myPlatforms));
  const [favs, setFavs] = useState<number[]>(myGames);
  const [preview, setPreview] = useState<string | null>(null);
  const [plays, setPlays] = useState<number[]>(played);
  const [gpMode, setGpMode] = useState(profile.gp_feed_mode);
  const [gpPicked, setGpPicked] = useState<number[]>(gpGames);
  const [now] = useState(() => Date.now());
  const [name, setName] = useState(profile.display_name);
  const [token, setToken] = useState(profile.username);
  const tokenLocked = !tokenClaimed || (usernameNextChange ? new Date(usernameNextChange).getTime() > now : false);
  const fmt = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const afterChange = fmt(new Date(new Date(now).setFullYear(new Date(now).getFullYear() + 2)));
  const nextDate = usernameNextChange
    ? new Date(usernameNextChange).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
    : "";

  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  const live = {
    id: profile.id,
    username: token.trim().toLowerCase() || profile.username,
    display_name: name.trim() || profile.display_name,
    avatar_url: preview ?? profile.avatar_url,
    is_verified: profile.is_verified,
  };

  return (
    <div className="mt-5 grid gap-6 sm:mt-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-10">
      {/* Live preview: above the fields on mobile, beside them (sticky) on desktop. */}
      <aside className="lg:order-2" aria-label="Live preview of your player card">
        <div className="lg:sticky lg:top-24">
          <p className="eyebrow mb-3 flex items-center gap-2 lg:mb-4">
            <span className="live-dot size-1.5 rounded-full bg-cyan" />
            Live preview
          </p>
          <PlayerCard
            profile={live}
            score={card.score}
            provisional={card.provisional}
            percentile={card.percentile}
            rank={card.rank}
            type={card.type}
            gg={card.gg}
            loadout={card.loadout}
            mine
            steamLinked={Boolean(profile.steam_id64)}
            className="mx-auto w-full max-w-[220px] sm:max-w-[280px] lg:max-w-none"
          />
        </div>
      </aside>

      <div className="min-w-0 space-y-6 lg:order-1">
        <form action={action} className="space-y-6">
          <section className={SECTION} data-keywords="name display g token username bio avatar photo picture country">
            <h2 className="eyebrow">Basics</h2>
            <div className="flex flex-wrap items-center gap-4">
              {preview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={preview} alt="" className="size-16 rounded-full object-cover ring-1 ring-frost/20" />
              ) : (
                <Avatar profile={profile} size="lg" />
              )}
              <label className="btn-ghost btn-sm cursor-pointer has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-cyan">
                Change avatar
                <input
                  type="file"
                  name="avatar"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    setPreview(f ? URL.createObjectURL(f) : null);
                  }}
                />
              </label>
              <span className="text-xs text-muted">PNG, JPG, WEBP or GIF · up to 2 MB</span>
            </div>
            <label className="block space-y-1.5">
              <span className={LABEL}>Display name</span>
              <input name="display_name" required maxLength={40} defaultValue={profile.display_name} onChange={(e) => setName(e.target.value)} className="field-line" dir="auto" />
            </label>
            <label className="block space-y-1.5">
              <span className={LABEL}>G TOKEN</span>
              <input
                name="username"
                required
                pattern="gg|[a-z0-9_]{3,20}"
                defaultValue={profile.username}
                readOnly={tokenLocked}
                autoCapitalize="none"
                onChange={(e) => setToken(e.target.value)}
                className={`field-line font-mono ${tokenLocked ? "text-muted" : ""}`}
              />
              <span className="block text-xs text-muted">
                {!tokenClaimed ? (
                  <>
                    You haven&apos;t claimed your G TOKEN yet, and your first claim is free.{" "}
                    <Link href="/setup?step=identity&next=/settings" className="font-bold text-cyan underline-offset-4 hover:underline">
                      Claim your tag
                    </Link>
                    .
                  </>
                ) : tokenLocked ? (
                  <>
                    Locked. Your next change opens on <span className="num text-frost">{nextDate}</span>.
                  </>
                ) : (
                  <>
                    You can change it now. After a change, the next one opens on <span className="num text-frost">{afterChange}</span>.
                  </>
                )}{" "}
                {tokenClaimed && "First change 3 months after sign-up, then once every 2 years."}
              </span>
            </label>
            <label className="block space-y-1.5">
              <span className={LABEL}>Bio</span>
              <textarea name="bio" maxLength={280} rows={3} defaultValue={profile.bio ?? ""} placeholder="Main, role, rank you're chasing. 280 characters." className="field-line resize-none" dir="auto" />
            </label>
          </section>

          <section className={SECTION} data-keywords="games library rotation">
            <div className="flex items-baseline justify-between">
              <h2 className="eyebrow">Games I play</h2>
              <span className="num text-sm text-cyan">{plays.length}</span>
            </div>
            <p className="text-sm text-muted">Your feed and GP&apos;s are matched to these.</p>
            <GameChips games={games} name="plays" selected={plays} onToggle={(id) => setPlays(toggle(plays, id))} />
          </section>

          <section className={SECTION} data-keywords="gp clips videos feed">
            <h2 className="eyebrow">GP&apos;s feed</h2>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="What to show in GP's">
              {(
                [
                  ["my_games", "Games I play"],
                  ["picked", "Games I pick"],
                  ["all", "Everything"],
                ] as const
              ).map(([v, label]) => (
                <label key={v} className={pill(gpMode === v)}>
                  <input
                    type="radio"
                    name="gp_feed_mode"
                    value={v}
                    checked={gpMode === v}
                    onChange={() => setGpMode(v)}
                    className="sr-only"
                  />
                  {label}
                </label>
              ))}
            </div>
            <div hidden={gpMode !== "picked"}>
              <GameChips games={games} name="gp_game" selected={gpPicked} onToggle={(id) => setGpPicked(toggle(gpPicked, id))} />
            </div>
          </section>

          <section className={SECTION} data-keywords="pc playstation xbox switch mobile handle gamertag">
            <h2 className="eyebrow">Platforms</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {platforms.map((p) => {
                const on = picked.includes(p.id);
                return (
                  <div key={p.id} className="space-y-2">
                    <label className={`flex cursor-pointer items-center gap-3 rounded-2xl px-4 py-3 ring-1 transition-colors ${on ? "bg-cyan/10 ring-cyan/40" : "bg-frost/[.03] ring-frost/10 hover:bg-frost/[.06]"}`}>
                      <input
                        type="checkbox"
                        name="platform"
                        value={p.id}
                        checked={on}
                        onChange={() => setPicked(toggle(picked, p.id))}
                        className="size-4 accent-cyan"
                      />
                      <span className="font-medium">{p.name}</span>
                    </label>
                    {on && (
                      <input
                        name={`handle_${p.id}`}
                        defaultValue={myPlatforms[p.id] ?? ""}
                        maxLength={60}
                        placeholder="Your name on this platform"
                        aria-label={`${p.name} handle`}
                        className="field-line font-mono text-sm"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          <section className={SECTION} data-keywords="main favorite favourite top games">
            <div className="flex items-baseline justify-between">
              <h2 className="eyebrow">Favourite games</h2>
              <span className="num text-sm text-cyan">
                {favs.length}/{MAX_GAMES}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {games.map((g) => {
                const on = favs.includes(g.id);
                const disabled = !on && favs.length >= MAX_GAMES;
                return (
                  <label key={g.id} className={pill(on, disabled)}>
                    <input
                      type="checkbox"
                      name="game"
                      value={g.id}
                      checked={on}
                      disabled={disabled}
                      onChange={() => setFavs(toggle(favs, g.id))}
                      className="sr-only"
                    />
                    {g.name}
                  </label>
                );
              })}
            </div>
          </section>

          <div className="flex flex-wrap items-center gap-4">
            <SubmitButton pendingText="Saving..." className="btn bg-frost text-void hover:bg-white">
              Save card
            </SubmitButton>
            <FormError error={state.error} fix={state.fix} />
            {state.ok && <p role="status" className="rounded-full bg-cyan/10 px-4 py-2 text-sm text-cyan">{state.message}</p>}
          </div>
        </form>
        {children}
      </div>
    </div>
  );
}

function GameChips({
  games,
  name,
  selected,
  onToggle,
}: {
  games: Game[];
  name: string;
  selected: number[];
  onToggle: (id: number) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {games.map((g) => {
        const on = selected.includes(g.id);
        return (
          <label key={g.id} className={pill(on)}>
            <input type="checkbox" name={name} value={g.id} checked={on} onChange={() => onToggle(g.id)} className="sr-only" />
            {g.name}
          </label>
        );
      })}
    </div>
  );
}
