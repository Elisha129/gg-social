"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/app/actions";
import { createClient, getUserId } from "@/lib/supabase/server";

const DAY = () => new Date(Date.now() - 86_400_000).toISOString();

async function requireUser() {
  const id = await getUserId();
  if (!id) redirect("/login?next=/ask");
  return id;
}

/** Post a question about a game. At most 10 a day per player. */
export async function askQuestion(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireUser();
  const supabase = await createClient();
  const gameId = Number(form.get("game_id"));
  const body = String(form.get("body") ?? "").trim();
  if (!gameId) return { error: "Pick the game your question is about." };
  if (body.length < 10) return { error: "Ask a bit more: at least 10 characters." };
  if (body.length > 500) return { error: "Keep it under 500 characters." };

  const { count } = await supabase.from("expert_questions").select("id", { count: "exact", head: true }).eq("author_id", me).gt("created_at", DAY());
  if ((count ?? 0) >= 10) return { error: "You asked 10 questions today. Try again tomorrow." };

  const { data, error } = await supabase.from("expert_questions").insert({ author_id: me, game_id: gameId, body }).select("id").single();
  if (error || !data) return { error: error?.code === "42501" ? "Your account cannot post right now." : "Could not post. Try again." };
  revalidatePath("/ask");
  redirect(`/ask/${data.id}`);
}

/** Answer a question. At most 30 answers a day per player. */
export async function answerQuestion(questionId: number, _: FormState, form: FormData): Promise<FormState> {
  const me = await requireUser();
  const supabase = await createClient();
  const body = String(form.get("body") ?? "").trim();
  if (!body) return { error: "Write an answer first." };
  if (body.length > 1000) return { error: "Keep it under 1000 characters." };

  const { count } = await supabase.from("expert_answers").select("id", { count: "exact", head: true }).eq("author_id", me).gt("created_at", DAY());
  if ((count ?? 0) >= 30) return { error: "That is 30 answers today. Thanks! Try again tomorrow." };

  const { error } = await supabase.from("expert_answers").insert({ question_id: questionId, author_id: me, body });
  if (error) return { error: error.code === "42501" ? "Your account cannot post right now." : "Could not post. Try again." };
  revalidatePath(`/ask/${questionId}`);
  revalidatePath("/ask");
  return { ok: true };
}

export async function deleteQuestion(questionId: number) {
  const me = await requireUser();
  const supabase = await createClient();
  await supabase.from("expert_questions").delete().eq("id", questionId).eq("author_id", me);
  revalidatePath("/ask");
  redirect("/ask");
}

export async function deleteAnswer(answerId: number, questionId: number) {
  const me = await requireUser();
  const supabase = await createClient();
  await supabase.from("expert_answers").delete().eq("id", answerId).eq("author_id", me);
  revalidatePath(`/ask/${questionId}`);
}
