"use client";

import { useActionState, useRef } from "react";
import { createPost, type FormState } from "@/app/actions";
import type { Game } from "@/lib/types";
import { SubmitButton } from "./SubmitButton";

export function PostComposer({ games }: { games: Pick<Game, "id" | "name">[] }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, action] = useActionState(async (prev: FormState, data: FormData) => {
    const res = await createPost(prev, data);
    if (res.ok) formRef.current?.reset();
    return res;
  }, {} as FormState);

  return (
    <form ref={formRef} action={action} className="panel space-y-3">
      <label htmlFor="body" className="cap">
        New post
      </label>
      <textarea
        id="body"
        name="body"
        required
        maxLength={1000}
        rows={3}
        dir="auto"
        placeholder="What did you play today? A tip, a win, looking for a squad..."
        className="field resize-y"
      />
      <div className="flex flex-wrap items-center gap-3">
        <select name="game_id" className="field w-auto min-w-40 flex-1 sm:flex-none" defaultValue="">
          <option value="">No game</option>
          {games.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
        {state.error && <p className="text-sm text-frost">{state.error}</p>}
        <SubmitButton pendingText="Posting...">Post</SubmitButton>
      </div>
    </form>
  );
}
