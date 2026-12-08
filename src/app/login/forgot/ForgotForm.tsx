"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { requestPasswordReset, type FormState } from "@/app/actions";
import { SubmitButton } from "@/components/SubmitButton";

export function ForgotForm() {
  const [state, action] = useActionState(requestPasswordReset, {} as FormState);
  const [email, setEmail] = useState("");
  if (state.ok) {
    return (
      <div role="status" className="space-y-2 border-l-2 border-cyan pl-4">
        <p className="cap text-cyan">Check your inbox</p>
        <p className="text-lg">{state.message}</p>
        <Link href="/login" className="text-sm font-bold text-cyan underline-offset-4 hover:underline">Back to log in</Link>
      </div>
    );
  }
  return (
    <form action={action} className="space-y-5">
      <label className="block">
        <span className="mb-2 block font-mono text-[11px] font-bold tracking-[0.18em] text-muted uppercase">Email</span>
        <input name="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="field-line" />
      </label>
      {state.error && <p role="alert" className="rounded-2xl bg-pink/10 px-4 py-3 text-sm text-frost ring-1 ring-pink/40">{state.error}</p>}
      <SubmitButton pendingText="Sending..." className="btn-primary w-full">Send reset link</SubmitButton>
      <p className="text-sm text-muted">
        Remembered it? <Link href="/login" className="font-bold text-cyan underline-offset-4 hover:underline">Log in</Link>
      </p>
    </form>
  );
}
