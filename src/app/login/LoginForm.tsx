"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { signIn, type FormState } from "@/app/actions";
import { SubmitButton } from "@/components/SubmitButton";

export function LoginForm({ next }: { next: string }) {
  const [state, action] = useActionState(signIn, {} as FormState);
  // Controlled, so a wrong password does not wipe the email (form actions reset uncontrolled fields).
  const [email, setEmail] = useState("");
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="next" value={next} />
      <label className="block">
        <span className="mb-2 block font-mono text-[11px] font-bold tracking-[0.18em] text-muted uppercase">Email</span>
        <input name="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="field-line" />
      </label>
      <label className="block">
        <span className="mb-2 block font-mono text-[11px] font-bold tracking-[0.18em] text-muted uppercase">Password</span>
        <input name="password" type="password" required autoComplete="current-password" className="field-line" />
        <Link href="/login/forgot" className="mt-2 inline-block text-xs font-bold text-muted underline-offset-4 hover:text-frost hover:underline">
          Forgot password?
        </Link>
      </label>
      {state.error && (
        <p role="alert" className="rounded-2xl bg-pink/10 px-4 py-3 text-sm text-frost ring-1 ring-pink/40">
          {state.error}
        </p>
      )}
      <SubmitButton pendingText="Logging in..." className="btn-primary w-full">
        Log in
      </SubmitButton>
      <p className="text-sm text-muted">
        New here?{" "}
        <Link href="/signup" className="font-bold text-cyan underline-offset-4 hover:underline">
          Create your player card
        </Link>
      </p>
    </form>
  );
}
