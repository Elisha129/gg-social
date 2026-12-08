"use client";

import { useActionState, useOptimistic, useRef } from "react";
import { addComment, type FormState } from "@/app/actions";
import { SubmitButton } from "@/components/SubmitButton";
import { tap } from "@/lib/haptics";

/**
 * Reply box. Optimistic: your comment shows at once at the end of the thread (marked as
 * sending) and the server list takes over when it lands. On error it disappears and the
 * text stays in the box.
 */
export function CommentForm({ postId }: { postId: number }) {
  const ref = useRef<HTMLFormElement>(null);
  const [sending, addSending] = useOptimistic<string[], string>([], (list, body) => [...list, body]);
  const [state, action] = useActionState(async (prev: FormState, data: FormData) => {
    const body = String(data.get("body") ?? "").trim();
    if (body) {
      addSending(body);
      tap();
      ref.current?.reset();
    }
    const res = await addComment(postId, prev, data);
    if (!res.ok && ref.current) {
      const field = ref.current.elements.namedItem("body") as HTMLInputElement | null;
      if (field && !field.value) field.value = body;
    }
    return res;
  }, {} as FormState);

  return (
    <>
      {sending.map((body, i) => (
        <div key={i} className="sending flex gap-3 border-s-2 border-cyan/60 ps-4" aria-live="polite">
          <span aria-hidden className="mt-0.5 size-9 shrink-0 rounded-full bg-[linear-gradient(135deg,#ff2e88,#b07bff)] opacity-80" />
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline gap-2 text-sm">
              <span className="font-bold">You</span>
              <span className="text-xs text-muted">sending</span>
            </div>
            <p className="whitespace-pre-wrap break-words" dir="auto">
              {body}
            </p>
            <div data-sending-bar className="mt-2 w-24" />
          </div>
        </div>
      ))}
      <form ref={ref} action={action} className="flex flex-wrap gap-2 pt-2">
        <input name="body" required maxLength={500} dir="auto" placeholder="Write a reply" aria-label="Reply" className="field-line min-w-0 flex-1 text-base" />
        <SubmitButton pendingText="...">Reply</SubmitButton>
        {state.error && <p className="w-full text-sm">{state.error}</p>}
      </form>
    </>
  );
}
