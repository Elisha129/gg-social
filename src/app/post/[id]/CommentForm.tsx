"use client";

import { FormError } from "@/components/ux/FormError";
import { useActionState, useOptimistic, useRef } from "react";
import { addComment, type FormState } from "@/app/actions";
import { SubmitButton } from "@/components/SubmitButton";
import { tap } from "@/lib/haptics";
import { clearDraft, useDraftField, writeDraft } from "@/lib/drafts";
import { MentionMenu } from "@/components/ux/MentionMenu";

/**
 * Reply box. Optimistic: your comment shows at once at the end of the thread (marked as
 * sending) and the server list takes over when it lands. On error it disappears and the
 * text stays in the box.
 */
export function CommentForm({ postId, autoFocus = false, onSent }: { postId: number; autoFocus?: boolean; onSent?: () => void }) {
  const ref = useRef<HTMLFormElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const draftKey = `reply:${postId}`;
  useDraftField(field, draftKey);
  const [sending, addSending] = useOptimistic<string[], string>([], (list, body) => [...list, body]);
  const [state, action] = useActionState(async (prev: FormState, data: FormData) => {
    const body = String(data.get("body") ?? "").trim();
    if (body) {
      addSending(body);
      tap();
      clearDraft(draftKey);
      ref.current?.reset();
    }
    const res = await addComment(postId, prev, data);
    if (res.ok) onSent?.();
    if (!res.ok && ref.current) {
      const field = ref.current.elements.namedItem("body") as HTMLInputElement | null;
      if (field && !field.value) field.value = body;
      writeDraft(draftKey, body);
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
        <span className="relative min-w-0 flex-1">
          <input ref={field} name="body" required maxLength={500} dir="auto" autoFocus={autoFocus} autoComplete="off" placeholder="Write a reply · @ to mention" aria-label="Reply" className="field-line w-full text-base" />
          <MentionMenu field={field} />
        </span>
        <SubmitButton pendingText="...">Reply</SubmitButton>
        <FormError error={state.error} fix={state.fix} />
      </form>
    </>
  );
}
