import type { Metadata } from "next";
import Link from "next/link";
import { APPEALS_EMAIL, LADDER } from "@/lib/policy";

export const metadata: Metadata = {
  title: "Community guidelines",
  description: "How we play on GG: respectful competition, no hate, no cheating, and how rules are enforced.",
};

const RULES: { title: string; body: string; examples: string[] }[] = [
  {
    title: "Compete hard, stay respectful",
    body: "Trash talk about the game is part of the fun. Attacking the person is not. Roast the play, not the player.",
    examples: ["Targeted insults, bullying or pile-ons", "Posting someone's private info (doxxing)", "Threats, even as a joke"],
  },
  {
    title: "No hate",
    body: "Nobody gets attacked for who they are: race, ethnicity, nationality, religion, gender, sexual orientation, disability or age.",
    examples: ["Slurs and hateful symbols", "Content that praises hate groups or violence", "Usernames or G TOKENs built around hate"],
  },
  {
    title: "Earn it: no cheating showcases",
    body: "GG ranks players on real skill. Content that shows off or sells ways to cheat hurts every honest player.",
    examples: ["GP's using aimbots, wallhacks or other cheats", "Selling or promoting boosting, account sharing or cheat tools", "Faking stats, ranks or a PRO tag"],
  },
  {
    title: "Keep it real",
    body: "Be who you are. The PRO tag is for verified pro players, creators and experts, and it is given only after a review.",
    examples: ["Pretending to be another player, team or brand", "Spam, scams, fake giveaways and phishing links", "Mass-following or buying gg"],
  },
  {
    title: "Keep it safe for everyone",
    body: "GG is for players 13 and up. No sexual content, no graphic violence, and nothing that encourages self-harm.",
    examples: ["Sexual or nude content", "Gore or real-world violence", "Content that encourages self-harm or dangerous challenges"],
  },
];

/** Public community guidelines, written by policy-lead, owned by head-of-trust-safety. */
export default function GuidelinesPage() {
  return (
    <article className="mx-auto max-w-3xl">
      <p className="eyebrow">Community guidelines</p>
      <h1 className="type-poster mt-2 text-6xl sm:text-8xl">
        Play <span className="text-holo">fair.</span>
      </h1>
      <p className="mt-5 max-w-2xl text-lg text-frost/90">
        GG is where players show what they can do. These rules keep it competitive, fair and fun for everyone.
        They apply to POST&apos;s, GP&apos;s, stories, comments, profiles and G TOKENs.
      </p>

      <ol className="mt-10 space-y-4">
        {RULES.map((r, i) => (
          <li key={r.title} data-spot className="glass reveal rounded-[28px] p-6 sm:p-7" style={{ "--i": i } as React.CSSProperties}>
            <h2 className="flex items-baseline gap-3 font-display text-2xl font-black tracking-wide uppercase">
              <span className="num text-cyan">{String(i + 1).padStart(2, "0")}</span>
              {r.title}
            </h2>
            <p className="mt-3 text-frost/90">{r.body}</p>
            <p className="mt-4 font-mono text-[11px] tracking-[0.15em] text-muted uppercase">Not allowed</p>
            <ul className="mt-2 grid gap-1.5 text-sm text-frost/80">
              {r.examples.map((e) => (
                <li key={e} className="flex gap-2">
                  <span aria-hidden className="text-pink">×</span>
                  {e}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>

      <section className="mt-12" aria-labelledby="ladder">
        <p className="eyebrow">Enforcement</p>
        <h2 id="ladder" className="mt-1 font-display text-3xl font-black tracking-wide uppercase">How we enforce</h2>
        <p className="mt-3 text-frost/90">
          A person on our team reviews every case. Bad language is flagged to the team, never punished automatically.
          Most cases move up one step at a time; severe cases (threats, hate, sexual content involving minors) can skip straight to a ban.
        </p>
        <ol className="mt-6 grid gap-3 sm:grid-cols-4">
          {LADDER.map((l, i) => (
            <li key={l.step} className="glass rounded-[24px] p-5">
              <p className="num text-sm text-cyan">Step {i + 1}</p>
              <p className="mt-1 font-display text-xl font-black tracking-wide uppercase">{l.step}</p>
              <p className="mt-2 text-sm text-muted">{l.what}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-12 grid gap-4 sm:grid-cols-2">
        <div className="glass rounded-[28px] p-6">
          <h2 className="font-display text-2xl font-black tracking-wide uppercase">See something?</h2>
          <p className="mt-2 text-sm text-frost/90">
            Tap <strong>Report</strong> on any POST, GP, story, comment or profile. Reports are private: the player is not told who reported them.
          </p>
        </div>
        <div className="glass rounded-[28px] p-6">
          <h2 className="font-display text-2xl font-black tracking-wide uppercase">Appeals</h2>
          <p className="mt-2 text-sm text-frost/90">
            If you think we got it wrong, email{" "}
            <a href={`mailto:${APPEALS_EMAIL}`} className="text-frost underline">{APPEALS_EMAIL}</a> with your G TOKEN within 30 days.
            A different team member reviews it.
          </p>
        </div>
      </section>

      <p className="mt-10 text-sm text-muted">
        Last updated 8 December 2026. <Link href="/" className="text-frost hover:underline">Back to GG</Link>
      </p>
    </article>
  );
}
