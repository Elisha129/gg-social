"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signIn, type FormState } from "@/app/actions";
import { SubmitButton } from "@/components/SubmitButton";

export function LoginForm({ next }: { next: string }) {
  const [state, action] = useActionState(signIn, {} as FormState);
  return (
    <form action={action} className="space-y-6">
      <input type="hidden" name="next" value={next} />
      <label className="block">
        <span className="cap">Email</span>
        <input name="email" type="email" required autoComplete="email" className="field-line" />
      </label>
      <label className="block">
        <span className="cap">Password</span>
        <input name="password" type="password" required autoComplete="current-password" className="field-line" />
      </label>
      {state.error && (
        <p role="alert" className="text-sm">
          {state.error}
        </p>
      )}
      <SubmitButton pendingText="Logging in..." className="btn-primary w-full">
        Log in
      </SubmitButton>
      <p className="text-sm text-muted">
        New here?{" "}
        <Link href="/signup" className="text-frost underline-offset-4 hover:underline">
          Create your player card
        </Link>
      </p>
    </form>
  );
}
