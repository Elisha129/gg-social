import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Avatar } from "@/components/Avatar";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { getDropProgress, getPings, splitPings, type Ping } from "@/lib/data";
import { ago } from "@/lib/format";
import { createClient, getUserId } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Pings" };

const VERB: Record<Ping["kind"], string> = { gg: "gave you gg", reply: "replied", follow: "followed you" };

type Row = Ping & { others: Ping["who"][] };

/** Folds every gg on the same post into one row: "Kite, Rhino +4 gave you gg". */
function fold(items: Ping[]): Row[] {
  const out: Row[] = [];
  const byPost = new Map<number, Row>();
  for (const p of items) {
    if (p.kind === "gg" && p.postId != null) {
      const row = byPost.get(p.postId);
      if (row) {
        row.others.push(p.who);
        continue;
      }
      const fresh = { ...p, others: [] };
      byPost.set(p.postId, fresh);
      out.push(fresh);
    } else out.push({ ...p, others: [] });
  }
  return out;
}

/** Pings: calm, dense rows. Drop progress pinned on top; today vs earlier. */
export default async function PingsPage() {
  const me = await getUserId();
  if (!me) redirect("/login");
  const supabase = await createClient();
  const [pings, drop] = await Promise.all([getPings(supabase, me, 60), getDropProgress(supabase, me)]);
  const { today, earlier } = splitPings(pings);
  const groups = [
    { title: "Today", items: fold(today) },
    { title: "Earlier", items: fold(earlier) },
  ].filter((g) => g.items.length);

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="type-poster text-7xl sm:text-8xl">Pings</h1>

      <section className="card mt-6 flex items-center gap-4 p-4">
        <span className="cap-patch grid size-12 shrink-0 place-items-center bg-line-hi">
          <span className="cap-patch grid size-[44px] place-items-center bg-raised font-pixel text-sm text-cyan">?</span>
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-base font-black tracking-wide uppercase">Next drop</p>
          <p className="text-sm text-muted">{drop.left} more gg on your posts unlocks a cosmetic.</p>
        </div>
        {/* GG Pink: the one key number on this screen */}
        <span className="num text-3xl text-pink">
          {drop.into}
          <span className="text-base text-muted">/{drop.per}</span>
        </span>
      </section>

      {groups.length === 0 ? (
        <div className="py-16 text-center">
          <p className="type-title text-4xl">No pings yet.</p>
          <p className="mt-2 text-muted">Post something. The gg will come.</p>
        </div>
      ) : (
        groups.map((g) => (
          <section key={g.title} className="mt-8">
            <h2 className="eyebrow mb-2">{g.title}</h2>
            <ul className="border-t border-line">
              {g.items.map((p, i) => (
                <li key={i} className="hair">
                  <Link href={p.postId ? `/post/${p.postId}` : p.who ? `/u/${p.who.username}` : "#"} className="flex items-start gap-3 px-1 py-3 hover:bg-surface/40">
                    <span className="relative shrink-0">
                      <Avatar profile={p.who} size="sm" />
                      {p.others[0] !== undefined && (
                        <span className="absolute -right-2 -bottom-1 rounded-full border-2 border-void">
                          <Avatar profile={p.others[0]} size="xs" />
                        </span>
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 text-sm">
                        <span className="truncate font-bold" dir="auto">{p.who?.display_name ?? "Player"}</span>
                        {p.who?.is_verified && <VerifiedBadge />}
                        {p.others.length > 0 && <span className="num shrink-0 text-xs text-frost">+{p.others.length}</span>}
                        <span className="shrink-0 text-muted">{VERB[p.kind]}</span>
                      </span>
                      {p.text && (
                        <span className="mt-0.5 block truncate text-sm text-muted" dir="auto">
                          {p.kind === "reply" ? p.text : `“${p.text}”`}
                        </span>
                      )}
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      {p.kind === "gg" && <span className="grid h-6 place-items-center rounded-full bg-cyan px-2 font-display text-[11px] font-black text-void">gg</span>}
                      <span className="font-mono text-xs text-muted">{ago(p.at)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
