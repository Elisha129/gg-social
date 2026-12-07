"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signIn, type FormState } from "@/app/actions";
import { SubmitButton } from "@/components/SubmitButton";

export function LoginForm({ next }: { next: string }) {
  const [state, action] = useActionState(signIn, {} as FormState);
  return (
    <form action={action} className="panel space-y-4">
      <input type="hidden" name="next" value={next} />
      <label className="block space-y-1.5">
        <span className="cap">Email</span>
        <input name="email" type="email" required autoComplete="email" className="field" />
      </label>
      <label className="block space-y-1.5">
        <span className="cap">Password</span>
        <input name="password" type="password" required autoComplete="current-password" className="field" />
      </label>
      {state.error && <p role="alert" className="text-sm">{state.error}</p>}
      <div className="flex flex-wrap items-center gap-4">
        <SubmitButton pendingText="Logging in...">Log in</SubmitButton>
        <Link href="/signup" className="text-sm text-muted hover:text-frost">
          New here? Sign up
        </Link>
      </div>
    </form>
  );
}
