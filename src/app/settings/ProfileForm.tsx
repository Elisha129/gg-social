"use client";

import { useActionState, useState } from "react";
import { updateProfile, type FormState } from "@/app/actions";
import { Avatar } from "@/components/Avatar";
import { SubmitButton } from "@/components/SubmitButton";
import type { Game, Platform, Profile } from "@/lib/types";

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
}: {
  profile: Profile;
  platforms: Platform[];
  games: Game[];
  myPlatforms: Record<string, string>;
  myGames: number[];
  played: number[];
  gpGames: number[];
  usernameNextChange: string | null;
}) {
  const [state, action] = useActionState(updateProfile, {} as FormState);
  const [picked, setPicked] = useState<string[]>(Object.keys(myPlatforms));
  const [favs, setFavs] = useState<number[]>(myGames);
  const [preview, setPreview] = useState<string | null>(null);
  const [plays, setPlays] = useState<number[]>(played);
  const [gpMode, setGpMode] = useState(profile.gp_feed_mode);
  const [gpPicked, setGpPicked] = useState<number[]>(gpGames);
  const [now] = useState(() => Date.now());
  const tokenLocked = usernameNextChange ? new Date(usernameNextChange).getTime() > now : false;
  const fmt = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const afterChange = fmt(new Date(new Date(now).setFullYear(new Date(now).getFullYear() + 2)));
  const nextDate = usernameNextChange
    ? new Date(usernameNextChange).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
    : "";

  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  return (
    <form action={action} className="space-y-6">
      <section className="panel space-y-4">
        <h2 className="cap">Basics</h2>
        <div className="flex items-center gap-4">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="" className="cut-sm size-24 object-cover" />
          ) : (
            <Avatar profile={profile} size="lg" />
          )}
          <label className="btn-ghost btn-sm">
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
          <span className="cap">Display name</span>
          <input name="display_name" required maxLength={40} defaultValue={profile.display_name} className="field" dir="auto" />
        </label>
        <label className="block space-y-1.5">
          <span className="cap">G Token</span>
          <input
            name="username"
            required
            pattern="[a-z0-9_]{3,20}"
            defaultValue={profile.username}
            readOnly={tokenLocked}
            autoCapitalize="none"
            className={`field font-mono ${tokenLocked ? "text-muted" : ""}`}
          />
          <span className="block text-xs text-muted">
            {tokenLocked ? (
              <>
                Locked. Your next change opens on <span className="num text-frost">{nextDate}</span>.
              </>
            ) : (
              <>
                You can change it now. After a change, the next one opens on <span className="num text-frost">{afterChange}</span>.
              </>
            )}{" "}
            First change 3 months after sign-up, then once every 2 years.
          </span>
        </label>
        <label className="block space-y-1.5">
          <span className="cap">Bio</span>
          <textarea name="bio" maxLength={280} rows={3} defaultValue={profile.bio ?? ""} className="field" dir="auto" />
        </label>
      </section>

      <section className="panel space-y-4">
        <div className="flex items-baseline justify-between">
          <h2 className="cap">Games I play</h2>
          <span className="num text-sm text-cyan">{plays.length}</span>
        </div>
        <p className="text-sm text-muted">Your feed and GP&apos;s are matched to these.</p>
        <GameChips games={games} name="plays" selected={plays} onToggle={(id) => setPlays(toggle(plays, id))} />
      </section>

      <section className="panel space-y-4">
        <h2 className="cap">GP&apos;s feed</h2>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="What to show in GP's">
          {(
            [
              ["my_games", "Games I play"],
              ["picked", "Games I pick"],
              ["all", "Everything"],
            ] as const
          ).map(([v, label]) => (
            <label key={v} className={`chip cut-sm cursor-pointer ${gpMode === v ? "bg-cyan/10 text-cyan" : ""}`}>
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

      <section className="panel space-y-4">
        <h2 className="cap">Platforms</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {platforms.map((p) => {
            const on = picked.includes(p.id);
            return (
              <div key={p.id} className="space-y-2">
                <label className="flex cursor-pointer items-center gap-2">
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
                    className="field font-mono text-sm"
                  />
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="panel space-y-4">
        <div className="flex items-baseline justify-between">
          <h2 className="cap">Favourite games</h2>
          <span className="num text-sm text-cyan">
            {favs.length}/{MAX_GAMES}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {games.map((g) => {
            const on = favs.includes(g.id);
            const disabled = !on && favs.length >= MAX_GAMES;
            return (
              <label
                key={g.id}
                className={`chip cut-sm cursor-pointer select-none ${on ? "bg-cyan/10 text-cyan" : ""} ${
                  disabled ? "cursor-not-allowed opacity-40" : ""
                }`}
              >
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

      <div className="flex items-center gap-4">
        <SubmitButton pendingText="Saving...">Save</SubmitButton>
        {state.error && <p role="alert" className="text-sm">{state.error}</p>}
        {state.ok && <p className="text-sm text-cyan">{state.message}</p>}
      </div>
    </form>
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
          <label key={g.id} className={`chip cut-sm cursor-pointer select-none ${on ? "bg-cyan/10 text-cyan" : ""}`}>
            <input type="checkbox" name={name} value={g.id} checked={on} onChange={() => onToggle(g.id)} className="sr-only" />
            {g.name}
          </label>
        );
      })}
    </div>
  );
}
