import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/AuthShell";
import { BottleCap } from "@/components/BottleCap";
import { GameArt } from "@/components/GameArt";
import { PlayerCard } from "@/components/PlayerCard";
import { Ticker } from "@/components/Ticker";
import { getUserId } from "@/lib/supabase/server";

const DEMO = { id: "demo", username: "nova", display_name: "Nova", avatar_url: null, is_verified: true };

const FEATURES = [
  { n: "01", k: "One rank", t: "Every game you play feeds one GG score. Skill across games, not hours in one.", hue: "from-cyan/30" },
  { n: "02", k: "GP's", t: "Drop your best 60 seconds. A vertical feed of real plays, not highlight reels.", hue: "from-pink/30" },
  { n: "03", k: "Drops", t: "Every 25 gg you get unlocks a cosmetic. 1 in 100 is Legendary.", hue: "from-violet-hi/30" },
];

export default async function Home() {
  if (await getUserId()) redirect("/feed");

  return (
    <>
      <AuthShell
        eyebrow="Season 1 · the social network for players"
        title="Every game."
        accent="One rank."
        lead="Post your plays, drop your GP's, collect caps. Every gg you get counts."
        scroll
      >
        <div className="flex flex-wrap gap-3">
          <Link href="/signup" className="btn-primary">
            Create your player card
          </Link>
          <Link href="/login" className="btn-ghost">
            Log in
          </Link>
        </div>
        <dl className="grid max-w-md grid-cols-3 gap-2">
          {[
            ["GP's", "60s", "max"],
            ["Drops", "25", "gg each"],
            ["Rarity", "1%", "legendary"],
          ].map(([k, v, s]) => (
            <div key={k} data-spot className="glass rounded-2xl px-4 py-3">
              <dt className="font-mono text-[10px] tracking-[0.2em] text-muted uppercase">{k}</dt>
              <dd className="mt-1 flex items-baseline gap-1.5">
                <span className="num text-2xl text-frost">{v}</span>
                <span className="font-mono text-[11px] text-muted">{s}</span>
              </dd>
            </div>
          ))}
        </dl>
      </AuthShell>

      <div className="relative z-10 mt-20 -mx-4 sm:mx-0">
        <Ticker
          items={[
            { k: "Top score", v: "912", hot: true },
            { k: "Players", v: "online now" },
            { k: "Hot", v: "Counter-Strike 2" },
            { k: "GP's today", v: "1.2k" },
            { k: "Next drop", v: "every 25 gg" },
            { k: "Season", v: "1" },
          ]}
        />
      </div>

      {/* Showcase: the player card, the thing you get on day one. */}
      <section className="relative z-10 mt-24 grid items-center gap-12 md:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <p className="font-mono text-xs font-bold tracking-[0.2em] text-muted uppercase">Your identity</p>
          <h2 className="type-poster text-6xl sm:text-8xl">
            Your card.<br />
            <span className="text-holo">Your proof.</span>
          </h2>
          <p className="max-w-md text-lg text-frost/75">
            One holographic card with the number that matters. Skilled or persistent, top 3% or climbing, it&apos;s all on there.
          </p>
          <ul className="flex flex-wrap gap-5 pt-2">
            <BottleCap label="Skilled" mark="SK" sub="player type" tone="type" />
            <BottleCap label="Counter-Strike 2" mark="CS" sub="main" game="Counter-Strike 2" />
            <BottleCap label="Steam" mark="St" sub="platform" tone="platform" />
          </ul>
        </div>
        <PlayerCard profile={DEMO} score={847} percentile={96.8} rank={3} type="skilled" gg={22} className="mx-auto w-full max-w-[340px]" />
      </section>

      <section className="relative z-10 mt-28 grid gap-4 md:grid-cols-3">
        {FEATURES.map((f, i) => (
          <article key={f.k} data-spot style={{ "--i": i } as React.CSSProperties} className="glass reveal relative overflow-hidden rounded-[28px] p-7">
            <div aria-hidden className={`absolute inset-x-0 top-0 h-32 bg-gradient-to-b ${f.hue} to-transparent opacity-60`} />
            <p className="relative font-mono text-xs text-muted">{f.n}</p>
            <h3 className="type-poster relative mt-10 text-5xl">{f.k}</h3>
            <p className="relative mt-3 text-frost/75">{f.t}</p>
          </article>
        ))}
      </section>

      <section className="relative z-10 mt-28 overflow-hidden rounded-[32px]">
        <GameArt name="Counter-Strike 2" label={false} className="absolute inset-0 size-full opacity-70" />
        <div aria-hidden className="absolute inset-0 bg-[linear-gradient(90deg,#08070f_10%,rgb(8_7_15/.6)_60%,transparent)]" />
        <div className="relative flex flex-col gap-6 p-8 sm:p-14">
          <h2 className="type-poster text-6xl sm:text-8xl">
            Good game.<br />
            <span className="text-holo">Now prove it.</span>
          </h2>
          <div className="flex flex-wrap gap-3">
            <Link href="/signup" className="btn-primary">
              Create your player card
            </Link>
            <Link href="/login" className="btn-ghost">
              Log in
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
