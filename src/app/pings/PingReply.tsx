"use client";

import { useActionState, useRef, useState } from "react";
import { addComment, type FormState } from "@/app/actions";
import { FormError } from "@/components/ux/FormError";
import { SubmitButton } from "@/components/SubmitButton";

/** Answer a reply right from Pings: no trip to the post and back. */
export function PingReply({ postId, to }: { postId: number; to: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLFormElement>(null);
  const [state, action] = useActionState(async (prev: FormState, data: FormData) => {
    const res = await addComment(postId, prev, data);
    if (res.ok) ref.current?.reset();
    return res;
  }, {} as FormState);
  if (state.ok && !open) return null;
  return open ? (
    <form ref={ref} action={action} className="mt-2 flex flex-wrap gap-2 ps-12">
      <input name="body" required maxLength={500} dir="auto" autoFocus placeholder={`Reply to ${to}`} aria-label={`Reply to ${to}`} className="field-line min-w-0 flex-1 text-base" />
      <SubmitButton pendingText="...">Send</SubmitButton>
      {state.ok && <span role="status" className="w-full font-mono text-[11px] text-cyan">Sent. It&apos;s in the thread.</span>}
      <FormError error={state.error} fix={state.fix} />
    </form>
  ) : (
    <button type="button" onClick={() => setOpen(true)} className="mt-1 ms-12 font-display text-[11px] font-black tracking-[0.1em] text-cyan uppercase hover:text-frost">
      Reply
    </button>
  );
}
