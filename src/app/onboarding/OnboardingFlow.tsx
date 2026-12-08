"use client";

import { useMemo, useState, useTransition } from "react";
import { Avatar } from "@/components/Avatar";
import { BottleCap, monogram } from "@/components/BottleCap";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import type { Game, Platform, ProfileLite } from "@/lib/types";
import { finishOnboarding, skipOnboarding } from "./actions";

export type Suggestion = { profile: ProfileLite; followers: number; games: number[]; platforms: string[] };

const STEPS = ["Platforms", "Games", "Players"] as const;

export function OnboardingFlow({
  name,
  platforms,
  games,
  initialPlatforms,
  initialGames,
  suggestions,
}: {
  name: string;
  platforms: Platform[];
  games: Game[];
  initialPlatforms: string[];
  initialGames: number[];
  suggestions: Suggestion[];
}) {
  const [step, setStep] = useState(0);
  const [plats, setPlats] = useState<string[]>(initialPlatforms);
  const [plays, setPlays] = useState<number[]>(initialGames);
  const [follow, setFollow] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [pending, start] = useTransition();

  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const gameName = useMemo(() => new Map(games.map((g) => [g.id, g.name])), [games]);

  // Players who play your games first, then shared platforms, then the most followed.
  const ranked = useMemo(() => {
    return suggestions
      .map((s) => {
        const shared = s.games.filter((g) => plays.includes(g));
        const score = shared.length * 4 + s.platforms.filter((p) => plats.includes(p)).length + Math.log2(1 + s.followers) + (s.profile.is_verified ? 2 : 0);
        return { ...s, shared, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 12);
  }, [suggestions, plays, plats]);

  const shownGames = query ? games.filter((g) => g.name.toLowerCase().includes(query.toLowerCase())) : games;

  const finish = () => start(() => finishOnboarding({ platforms: plats, games: plays, follow }));
  const skip = () => start(() => skipOnboarding());

  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex items-center justify-between gap-4">
        <ol className="flex gap-2" aria-label="Steps">
          {STEPS.map((s, i) => (
            <li key={s} aria-current={i === step ? "step" : undefined} className="flex items-center gap-2">
              <span
                className={`h-1.5 rounded-full transition-all duration-300 ${i === step ? "w-10 bg-cyan shadow-[0_0_12px_rgb(25_230_255/.8)]" : i < step ? "w-6 bg-frost/70" : "w-6 bg-line"}`}
              />
              <span className="sr-only">{s}</span>
            </li>
          ))}
        </ol>
        <button type="button" onClick={skip} disabled={pending} className="eyebrow press hover:text-frost disabled:opacity-50">
          Skip for now
        </button>
      </div>

      <section key={step} className="reveal mt-8">
        <p className="eyebrow">
          Step {step + 1} of {STEPS.length} · {STEPS[step]}
        </p>

        {step === 0 && (
          <>
            <h1 className="type-poster mt-3 text-[56px] sm:text-[80px]">
              Where do you
              <br />
              <span className="text-holo">play, {name}?</span>
            </h1>
            <p className="mt-3 text-muted">Pick every platform you use. They go on your Rotation shelf.</p>
            <div className="mt-8 flex flex-wrap gap-x-3 gap-y-6">
              {platforms.map((p) => {
                const on = plats.includes(p.id);
                return (
                  <div key={p.id} className={`relative transition-opacity ${on ? "" : "opacity-45 hover:opacity-80"}`}>
                    <ul aria-hidden>
                      <BottleCap tone="platform" mark={monogram(p.name)} label={p.name} sub={on ? "picked" : undefined} />
                    </ul>
                    <button
                      type="button"
                      aria-pressed={on}
                      aria-label={p.name}
                      onClick={() => setPlats(toggle(plats, p.id))}
                      className="press absolute inset-0 rounded-[24px]"
                    />
                  </div>
                );
              })}
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <h1 className="type-poster mt-3 text-[56px] sm:text-[80px]">
              What are you
              <br />
              <span className="text-holo">playing?</span>
            </h1>
            <p className="mt-3 text-muted">Your feed and GP&apos;s are matched to these. Pick as many as you like.</p>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search games"
              aria-label="Search games"
              className="field-line mt-6"
            />
            <div className="mt-5 flex flex-wrap gap-2">
              {shownGames.map((g) => {
                const on = plays.includes(g.id);
                return (
                  <button
                    key={g.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setPlays(toggle(plays, g.id))}
                    className={`press rounded-full px-4 py-2 text-sm font-bold ring-1 transition-colors ${on ? "bg-cyan/15 text-cyan ring-cyan/60" : "text-frost/85 ring-frost/15 hover:ring-frost/35"}`}
                  >
                    {g.name}
                  </button>
                );
              })}
              {shownGames.length === 0 && <p className="text-sm text-muted">No game with that name yet.</p>}
            </div>
            <p className="num mt-4 text-sm text-muted">
              <span className="text-cyan">{plays.length}</span> picked
            </p>
          </>
        )}

        {step === 2 && (
          <>
            <h1 className="type-poster mt-3 text-[56px] sm:text-[80px]">
              Players
              <br />
              <span className="text-holo">to follow</span>
            </h1>
            <p className="mt-3 text-muted">Picked for your games and platforms. Follow a few to fill your feed.</p>
            {ranked.length === 0 ? (
              <p className="panel mt-8 text-muted">No players to suggest yet. You might be one of the first.</p>
            ) : (
              <ul className="mt-8 grid gap-3 sm:grid-cols-2">
                {ranked.map((s) => {
                  const on = follow.includes(s.profile.id);
                  return (
                    <li key={s.profile.id} data-spot className="glass flex items-center gap-3 rounded-[24px] p-3">
                      <Avatar profile={s.profile} size="md" />
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-2 truncate font-bold" dir="auto">
                          <span className="truncate">{s.profile.display_name}</span>
                          {s.profile.is_verified && <VerifiedBadge />}
                        </p>
                        <p className="truncate font-mono text-xs text-muted">
                          @{s.profile.username}
                          {s.shared.length > 0 ? ` · plays ${s.shared.slice(0, 2).map((g) => gameName.get(g)).join(", ")}` : s.followers ? ` · ${s.followers} followers` : ""}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-pressed={on}
                        aria-label={`${on ? "Unfollow" : "Follow"} ${s.profile.display_name}`}
                        onClick={() => setFollow(toggle(follow, s.profile.id))}
                        className={`press h-9 shrink-0 rounded-full px-4 font-display text-xs font-black tracking-[0.12em] uppercase ${on ? "bg-frost/10 text-frost ring-1 ring-frost/25" : "bg-frost text-void"}`}
                      >
                        {on ? "Following" : "Follow"}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </section>

      <div className="mt-10 flex items-center gap-3">
        {step > 0 && (
          <button type="button" onClick={() => setStep(step - 1)} disabled={pending} className="btn-ghost">
            Back
          </button>
        )}
        {step < STEPS.length - 1 ? (
          <button type="button" onClick={() => setStep(step + 1)} className="btn ml-auto bg-frost text-void hover:bg-white">
            Next
          </button>
        ) : (
          <button type="button" onClick={finish} disabled={pending} className="btn ml-auto bg-frost text-void hover:bg-white">
            {pending ? "Saving..." : "Let's play"}
          </button>
        )}
      </div>
    </div>
  );
}
