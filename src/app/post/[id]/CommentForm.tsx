"use client";

import { useActionState, useRef } from "react";
import { addComment, type FormState } from "@/app/actions";
import { SubmitButton } from "@/components/SubmitButton";

export function CommentForm({ postId }: { postId: number }) {
  const ref = useRef<HTMLFormElement>(null);
  const [state, action] = useActionState(async (prev: FormState, data: FormData) => {
    const res = await addComment(postId, prev, data);
    if (res.ok) ref.current?.reset();
    return res;
  }, {} as FormState);

  return (
    <form ref={ref} action={action} className="flex flex-wrap gap-2 pt-2">
      <input name="body" required maxLength={500} dir="auto" placeholder="Write a comment" aria-label="Comment" className="field min-w-0 flex-1" />
      <SubmitButton pendingText="...">Reply</SubmitButton>
      {state.error && <p className="w-full text-sm">{state.error}</p>}
    </form>
  );
}
