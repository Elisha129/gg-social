import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/Logo";
import { getUserId } from "@/lib/supabase/server";

const FEATURES = [
  { cap: "Profile", title: "One player card", text: "Your platforms, your favourite games, your story. Steam, PlayStation, Xbox and more in one place." },
  { cap: "Feed", title: "Share the GG", text: "Post wins, tips and clips. Give gg to the plays that earned it." },
  { cap: "Squad", title: "Find your people", text: "Follow players, become friends, and build a squad that plays what you play." },
];

export default async function Home() {
  if (await getUserId()) redirect("/feed");

  return (
    <div className="space-y-16 py-6 sm:py-12">
      <section className="grid items-center gap-10 md:grid-cols-[1.2fr_1fr]">
        <div className="space-y-6">
          <p className="cap text-cyan">Social network for players</p>
          <h1 className="font-display text-5xl leading-[0.95] font-black italic sm:text-7xl" style={{ fontStretch: "115%" }}>
            Earn the GG.
          </h1>
          <p className="font-display text-2xl font-extrabold text-cyan italic sm:text-3xl">Every game. One rank.</p>
          <p className="max-w-prose text-lg text-muted">
            Meet players across every game and platform. Share what you play, follow the people who play it well.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/signup" className="btn-primary">
              Create your player card
            </Link>
            <Link href="/login" className="btn-ghost">
              Log in
            </Link>
          </div>
        </div>
        <Logo className="mx-auto h-auto w-2/3 max-w-sm md:w-full" />
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {FEATURES.map((f) => (
          <div key={f.title} className="panel space-y-2">
            <p className="cap text-cyan">{f.cap}</p>
            <h2 className="font-display text-xl font-extrabold">{f.title}</h2>
            <p className="text-muted">{f.text}</p>
          </div>
        ))}
      </section>

      <p className="text-center text-sm text-muted">
        Coming next: a skill score built from your achievements, not your hours.
      </p>
    </div>
  );
}
