import type { Metadata } from "next";
import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { PROFILE_LITE } from "@/lib/data";
import { ago } from "@/lib/format";
import { getExperts } from "@/lib/skill";
import { createClient, getUserId } from "@/lib/supabase/server";
import type { ProfileLite } from "@/lib/types";
import { AskForm } from "./AskForm";
import { EmptyState } from "@/components/EmptyState";
import { PageTitle } from "@/components/PageTitle";

export const metadata: Metadata = { title: "Ask an Expert" };

type Q = { id: number; author_id: string; game_id: number; body: string; created_at: string };

export default async function AskPage({ searchParams }: PageProps<"/ask">) {
  const sp = await searchParams;
  const gameId = Number(sp.game) || null;
  const me = await getUserId();
  const supabase = await createClient();

  let query = supabase.from("expert_questions").select("id, author_id, game_id, body, created_at").eq("status", "visible").order("created_at", { ascending: false }).limit(40);
  if (gameId) query = query.eq("game_id", gameId);
  const [{ data: rows }, { data: games }] = await Promise.all([query, supabase.from("games").select("id, name").order("name")]);
  const questions = (rows ?? []) as Q[];
  const qids = questions.map((q) => q.id);

  const [{ data: answers }, { data: people }, experts] = await Promise.all([
    qids.length ? supabase.from("expert_answers").select("question_id, author_id").eq("status", "visible").in("question_id", qids) : Promise.resolve({ data: [] }),
    questions.length ? supabase.from("profiles").select(PROFILE_LITE).in("id", [...new Set(questions.map((q) => q.author_id))]) : Promise.resolve({ data: [] }),
    getExperts(supabase, questions.map((q) => q.game_id)),
  ]);
  const pmap = new Map(((people ?? []) as ProfileLite[]).map((p) => [p.id, p]));
  const gname = new Map((games ?? []).map((g) => [g.id as number, g.name as string]));
  const stats = new Map<number, { n: number; expert: boolean }>();
  for (const a of (answers ?? []) as { question_id: number; author_id: string }[]) {
    const q = questions.find((x) => x.id === a.question_id);
    const s = stats.get(a.question_id) ?? { n: 0, expert: false };
    s.n++;
    if (q && experts.get(q.game_id)?.has(a.author_id)) s.expert = true;
    stats.set(a.question_id, s);
  }
  const usedGames = [...new Set(questions.map((q) => q.game_id))];

  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle eyebrow="Ask an Expert" accent="the best.">
        Ask
      </PageTitle>
      <p className="mt-2 max-w-prose text-sm text-muted sm:mt-3 sm:text-base">
        Experts are the top 3 or top 10% by GG score in that game, and players with a PRO tag. Their answers are marked.
      </p>

      {me && (
        <section id="ask" data-spot className="glass mt-5 scroll-mt-20 rounded-[28px] p-5 sm:mt-8 sm:p-8">
          <AskForm games={(games ?? []) as { id: number; name: string }[]} gameId={gameId} />
        </section>
      )}

      <nav aria-label="Filter by game" className="no-scrollbar -mx-4 mt-8 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
        {[0, ...(gameId && !usedGames.includes(gameId) ? [gameId] : []), ...usedGames].map((g) => {
          const on = (gameId ?? 0) === g;
          return (
            <Link
              key={g}
              href={g ? `/ask?game=${g}` : "/ask"}
              aria-current={on ? "page" : undefined}
              className={`press shrink-0 rounded-full px-4 py-1.5 font-mono text-[11px] font-bold tracking-[0.12em] whitespace-nowrap uppercase ring-1 ${on ? "bg-cyan/15 text-cyan ring-cyan/50" : "text-muted ring-frost/10 hover:text-frost"}`}
            >
              {g ? (gname.get(g) ?? "Game") : "All games"}
            </Link>
          );
        })}
      </nav>

      {questions.length === 0 ? (
        <EmptyState
          className="mt-4"
          icon="ask"
          title="No questions yet."
          body="Ask the first one. The best players of that game answer, and their answers are marked."
          action={me ? { href: "#ask", label: "Ask a question" } : { href: "/login?next=/ask", label: "Log in to ask" }}
        />
      ) : (
        <ul className="mt-4 space-y-3">
          {questions.map((q, i) => {
            const a = pmap.get(q.author_id);
            const s = stats.get(q.id);
            return (
              <li key={q.id} className="reveal" style={{ ["--i" as string]: i }}>
                <Link href={`/ask/${q.id}`} data-spot className="glass block rounded-[22px] p-5 hover:bg-frost/5">
                  <div className="flex items-center gap-2 font-mono text-[11px] text-muted">
                    <span className="font-bold tracking-[0.12em] text-cyan uppercase">{gname.get(q.game_id) ?? "Game"}</span>
                    <span>·</span>
                    <span>{ago(q.created_at)}</span>
                  </div>
                  <p className="mt-2 text-lg leading-snug text-frost" dir="auto">
                    {q.body}
                  </p>
                  <div className="mt-3 flex items-center gap-2 text-xs text-muted">
                    {a && <Avatar profile={a} size="xs" />}
                    {a && (
                      <span className="flex items-center gap-1.5">
                        @{a.username}
                        {a.is_verified && <VerifiedBadge />}
                      </span>
                    )}
                    <span className="flex-1" />
                    {s?.expert && <span className="rounded-full bg-cyan/15 px-2 py-0.5 font-mono text-[10px] font-bold tracking-widest text-cyan uppercase">Expert answered</span>}
                    <span className="num">
                      {s?.n ?? 0} answer{s?.n === 1 ? "" : "s"}
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
