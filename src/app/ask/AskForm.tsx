"use client";

import { useActionState } from "react";
import type { FormState } from "@/app/actions";
import { askQuestion, answerQuestion } from "./actions";

export function AskForm({ games, gameId }: { games: { id: number; name: string }[]; gameId: number | null }) {
  const [state, action, pending] = useActionState<FormState, FormData>(askQuestion, {});
  return (
    <form action={action} className="space-y-4">
      <label className="block space-y-2">
        <span className="font-mono text-[11px] tracking-[0.2em] text-muted uppercase">Game</span>
        <select name="game_id" required defaultValue={gameId ?? ""} className="field-line w-full">
          <option value="" disabled>
            Pick a game
          </option>
          {games.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
      </label>
      <label className="block space-y-2">
        <span className="font-mono text-[11px] tracking-[0.2em] text-muted uppercase">Your question</span>
        <textarea name="body" required minLength={10} maxLength={500} rows={3} placeholder="How do I get past..." className="field-line w-full resize-y" dir="auto" />
      </label>
      {state.error && (
        <p role="alert" className="rounded-full bg-pink/15 px-4 py-2 text-sm text-pink">
          {state.error}
        </p>
      )}
      <button disabled={pending} className="btn-primary w-full sm:w-auto">
        {pending ? "Posting" : "Ask the experts"}
      </button>
    </form>
  );
}

export function AnswerForm({ questionId }: { questionId: number }) {
  const [state, action, pending] = useActionState<FormState, FormData>(answerQuestion.bind(null, questionId), {});
  return (
    <form action={action} className="space-y-3">
      <label className="sr-only" htmlFor="answer">
        Your answer
      </label>
      <textarea id="answer" name="body" required maxLength={1000} rows={3} placeholder="Share what worked for you" className="field-line w-full resize-y" dir="auto" />
      {state.error && (
        <p role="alert" className="rounded-full bg-pink/15 px-4 py-2 text-sm text-pink">
          {state.error}
        </p>
      )}
      <button disabled={pending} className="btn-primary">
        {pending ? "Posting" : "Answer"}
      </button>
    </form>
  );
}
