import Link from "next/link";
import { AuthScene } from "./AuthScene";
import { Avatar } from "./Avatar";
import { CountUp } from "./CountUp";
import { FollowButton } from "./FollowButton";
import { Ticker } from "./Ticker";
import { VerifiedBadge } from "./VerifiedBadge";
import { FEATURES } from "@/lib/pitch";
import type { Profile } from "@/lib/types";

/**
 * Profile page of the official GG account (G TOKEN "gg"). Built like the landing page:
 * 3D logo scene, poster headline, live ticker, the three promises. No GG score and no rank:
 * it is the platform, not a player. The OFFICIAL tag takes the rank's place.
 */
export function OfficialProfile({
  profile,
  me,
  isMe,
  following,
  followsMe,
  stats,
  ticker,
  children,
}: {
  profile: Profile;
  me: string | null;
  isMe: boolean;
  following: boolean;
  followsMe: boolean;
  stats: { followers: number; gps: number; posts: number; gg: number };
  ticker: { k: string; v: string | null; hot?: boolean }[];
  /** The Posts / GP's tabs. */
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto max-w-6xl">
      {/* Hero: same stage as the landing page */}
      <section className="relative md:flex md:min-h-[calc(100svh-12rem)] md:items-center">
        <div aria-hidden className="pointer-events-none absolute -top-24 right-[-10vw] z-0 hidden h-[90vh] w-[70vw] rounded-full bg-[radial-gradient(closest-side,rgb(255_46_136/.22),rgb(139_61_255/.14)_45%,transparent)] blur-2xl md:block" />
        <AuthScene className="-mx-4 -mt-6 h-64 sm:h-80 md:absolute md:-top-10 md:right-[calc(50%-50vw)] md:z-0 md:mx-0 md:mt-0 md:h-[calc(100svh-6rem)] md:w-[58vw]" />
        <div className="relative z-10 max-w-xl space-y-7 md:-mt-10">
          <p className="flex items-center gap-2.5 font-mono text-xs font-bold tracking-[0.2em] text-cyan uppercase">
            <span className="live-dot size-2 rounded-full bg-cyan shadow-[0_0_12px_#19e6ff]" />
            The GG platform account
          </p>

          <div className="flex items-center gap-4 sm:gap-5">
            <Avatar profile={profile} size="2xl" ring="story" />
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <p className="type-poster text-[30px] whitespace-nowrap sm:text-5xl">Official account</p>
                <VerifiedBadge className="scale-125" />
              </div>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-2 font-mono text-sm text-muted">
                @{profile.username}
                <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-extrabold tracking-[0.2em] text-frost uppercase ring-1 ring-frost/30">
                  <span aria-hidden className="size-1.5 rotate-45 bg-cyan" />
                  Not ranked
                </span>
              </p>
            </div>
          </div>

          <h1 className="type-poster text-[64px] leading-[0.86] sm:text-[104px]">
            <span className="sr-only">GG official account. </span>
            <span className="block">Every game.</span>
            <span className="text-holo block">One rank.</span>
          </h1>

          {profile.bio && (
            <p className="max-w-md text-lg leading-relaxed whitespace-pre-wrap text-frost/75" dir="auto">
              {profile.bio}
            </p>
          )}

          <div className="flex flex-wrap gap-3">
            {isMe ? (
              <Link href="/settings" className="btn-ghost">
                Edit card
              </Link>
            ) : me ? (
              <FollowButton targetId={profile.id} following={following} followsMe={followsMe} />
            ) : (
              <Link href="/signup" className="btn-primary">
                Create your player card
              </Link>
            )}
            <Link href={`/u/${profile.username}?tab=gps`} className="btn-ghost">
              Watch the tour
            </Link>
          </div>
        </div>
      </section>

      <div className="relative z-10 mt-14 -mx-4 sm:mx-0">
        <Ticker items={ticker} />
      </div>

      {/* Account numbers: real counts only */}
      <section className="relative z-10 mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Followers", value: stats.followers, cls: "" },
          { label: "GP's", value: stats.gps, cls: "text-cyan" },
          { label: "Posts", value: stats.posts, cls: "" },
          { label: "gg received", value: stats.gg, cls: "" },
        ].map((s) => (
          <div key={s.label} data-spot className="glass min-w-0 rounded-[28px] p-5">
            <p className="eyebrow">{s.label}</p>
            <CountUp value={s.value} className={`num mt-2 block text-4xl leading-none ${s.cls}`} />
          </div>
        ))}
      </section>

      {/* The three promises, as on the landing page */}
      <section className="relative z-10 mt-12 grid gap-4 md:grid-cols-3">
        {FEATURES.map((f, i) => (
          <article key={f.k} data-spot style={{ "--i": i } as React.CSSProperties} className="glass reveal relative overflow-hidden rounded-[28px] p-7">
            <div aria-hidden className={`absolute inset-x-0 top-0 h-32 bg-gradient-to-b ${f.hue} to-transparent opacity-60`} />
            <p className="relative font-mono text-xs text-muted">{f.n}</p>
            <h2 className="type-poster relative mt-10 text-5xl">{f.k}</h2>
            <p className="relative mt-3 text-frost/75">{f.t}</p>
          </article>
        ))}
      </section>

      <section className="relative z-10 mt-14">
        <p className="eyebrow">From the team</p>
        <h2 className="type-poster mt-1 mb-5 text-5xl">Updates</h2>
        {children}
      </section>
    </div>
  );
}
