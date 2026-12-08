import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/Avatar";
import { ReportButton } from "@/components/ReportButton";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { PROFILE_LITE } from "@/lib/data";
import { ago } from "@/lib/format";
import { getExperts } from "@/lib/skill";
import { createClient, getUserId } from "@/lib/supabase/server";
import type { ProfileLite } from "@/lib/types";
import { deleteAnswer, deleteQuestion } from "../actions";
import { AnswerForm } from "../AskForm";

export const metadata: Metadata = { title: "Ask an Expert" };

type A = { id: number; author_id: string; body: string; created_at: string };

export default async function QuestionPage({ params }: PageProps<"/ask/[id]">) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const me = await getUserId();
  const supabase = await createClient();

  const { data: q } = await supabase.from("expert_questions").select("id, author_id, game_id, body, created_at, games(name)").eq("id", id).maybeSingle();
  if (!q) notFound();
  const gameName = (q.games as unknown as { name: string } | null)?.name ?? "Game";

  const [{ data: rows }, experts] = await Promise.all([
    supabase.from("expert_answers").select("id, author_id, body, created_at").eq("question_id", id).eq("status", "visible").order("created_at"),
    getExperts(supabase, [q.game_id]),
  ]);
  const ex = experts.get(q.game_id) ?? new Map<string, "pro" | "top">();
  const answers = ((rows ?? []) as A[]).sort((a, b) => Number(ex.has(b.author_id)) - Number(ex.has(a.author_id)));
  const { data: people } = await supabase.from("profiles").select(PROFILE_LITE).in("id", [...new Set([q.author_id, ...answers.map((a) => a.author_id)])]);
  const pmap = new Map(((people ?? []) as ProfileLite[]).map((p) => [p.id, p]));
  const asker = pmap.get(q.author_id);

  return (
    <div className="mx-auto max-w-3xl">
      <Link href={`/ask?game=${q.game_id}`} className="eyebrow hover:text-frost">
        ← {gameName} questions
      </Link>

      <article data-spot className="glass mt-4 rounded-[28px] p-6 sm:p-8">
        <p className="font-mono text-[11px] font-bold tracking-[0.12em] text-cyan uppercase">{gameName}</p>
        <h1 className="mt-3 text-2xl leading-snug font-bold text-frost sm:text-3xl" dir="auto">
          {q.body}
        </h1>
        <div className="mt-4 flex items-center gap-2 text-sm text-muted">
          {asker && (
            <Link href={`/u/${asker.username}`} className="flex items-center gap-2 hover:text-frost">
              <Avatar profile={asker} size="xs" />@{asker.username}
            </Link>
          )}
          <span>· {ago(q.created_at)}</span>
          <span className="flex-1" />
          {me === q.author_id && (
            <form action={deleteQuestion.bind(null, q.id)}>
              <button className="font-mono text-xs text-muted uppercase hover:text-pink">Delete</button>
            </form>
          )}
          {me && me !== q.author_id && <ReportButton type="question" id={q.id} />}
        </div>
      </article>

      <h2 className="type-title mt-10 text-3xl">
        {answers.length} answer{answers.length === 1 ? "" : "s"}
      </h2>
      <ul className="mt-4 space-y-3">
        {answers.map((a) => {
          const p = pmap.get(a.author_id);
          const why = ex.get(a.author_id);
          return (
            <li
              key={a.id}
              data-spot
              className={`glass rounded-[22px] p-5 ${why ? "shadow-[0_0_0_1.5px_var(--color-cyan),0_0_30px_rgb(25_230_255/.2)]" : ""}`}
            >
              <div className="flex items-center gap-3">
                {p && <Avatar profile={p} size="sm" />}
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    {p ? (
                      <Link href={`/u/${p.username}`} className="truncate font-bold hover:text-cyan" dir="auto">
                        {p.display_name}
                      </Link>
                    ) : (
                      <span className="font-bold">Player</span>
                    )}
                    {p?.is_verified && <VerifiedBadge />}
                  </span>
                  <span className="block font-mono text-[11px] text-muted">{ago(a.created_at)}</span>
                </span>
                {why && (
                  <span className="shrink-0 rounded-full bg-cyan/15 px-2.5 py-1 font-mono text-[10px] font-bold tracking-widest text-cyan uppercase">
                    {why === "pro" ? "Expert · PRO" : `Expert · top in ${gameName}`}
                  </span>
                )}
              </div>
              <p className="mt-3 leading-relaxed whitespace-pre-wrap text-frost/90" dir="auto">
                {a.body}
              </p>
              {me === a.author_id && (
                <form action={deleteAnswer.bind(null, a.id, q.id)} className="mt-2 text-right">
                  <button className="font-mono text-xs text-muted uppercase hover:text-pink">Delete</button>
                </form>
              )}
              {me && me !== a.author_id && (
                <div className="mt-2 text-right">
                  <ReportButton type="answer" id={a.id} />
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {me && (
        <section data-spot className="glass mt-6 rounded-[28px] p-5 sm:p-6">
          <p className="eyebrow mb-3">Your answer</p>
          <AnswerForm questionId={q.id} />
        </section>
      )}
    </div>
  );
}
