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
}: {
  profile: Profile;
  platforms: Platform[];
  games: Game[];
  myPlatforms: Record<string, string>;
  myGames: number[];
}) {
  const [state, action] = useActionState(updateProfile, {} as FormState);
  const [picked, setPicked] = useState<string[]>(Object.keys(myPlatforms));
  const [favs, setFavs] = useState<number[]>(myGames);
  const [preview, setPreview] = useState<string | null>(null);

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
          <span className="cap">Username</span>
          <input
            name="username"
            required
            pattern="[a-z0-9_]{3,20}"
            defaultValue={profile.username}
            autoCapitalize="none"
            className="field font-mono"
          />
        </label>
        <label className="block space-y-1.5">
          <span className="cap">Bio</span>
          <textarea name="bio" maxLength={280} rows={3} defaultValue={profile.bio ?? ""} className="field" dir="auto" />
        </label>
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
