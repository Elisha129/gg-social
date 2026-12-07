import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/AuthShell";
import { getUserId } from "@/lib/supabase/server";

export default async function Home() {
  if (await getUserId()) redirect("/feed");

  return (
    <AuthShell
      eyebrow="The social network for players"
      title={
        <>
          Every game.
          <br />
          One rank.
        </>
      }
      lead="Post your plays, drop your GP's, collect caps. Every gg you get counts."
    >
      <div className="flex flex-wrap gap-3">
        <Link href="/signup" className="btn-primary">
          Create your player card
        </Link>
        <Link href="/login" className="btn-ghost">
          Log in
        </Link>
      </div>
      <dl className="grid max-w-sm grid-cols-3 border-y border-line py-4">
        {[
          ["GP's", "60s max"],
          ["Drops", "every 25 gg"],
          ["Rank", "coming"],
        ].map(([k, v], i) => (
          <div key={k} className={i ? "border-l border-line pl-4" : ""}>
            <dt className="cap">{k}</dt>
            <dd className="mt-2 font-mono text-sm text-frost">{v}</dd>
          </div>
        ))}
      </dl>
    </AuthShell>
  );
}
