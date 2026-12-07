"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signUp, type FormState } from "@/app/actions";
import { SubmitButton } from "@/components/SubmitButton";

export function SignupForm() {
  const [state, action] = useActionState(signUp, {} as FormState);

  if (state.ok && state.message) {
    return (
      <div className="panel space-y-2">
        <p className="cap text-cyan">Almost there</p>
        <p>{state.message}</p>
      </div>
    );
  }

  return (
    <form action={action} className="panel space-y-4">
      <label className="block space-y-1.5">
        <span className="cap">Display name</span>
        <input name="display_name" required maxLength={40} className="field" placeholder="Eden" />
      </label>
      <label className="block space-y-1.5">
        <span className="cap">G Token</span>
        <input
          name="username"
          required
          pattern="[a-z0-9_]{3,20}"
          title="3 to 20 characters: lowercase letters, numbers or _"
          autoCapitalize="none"
          className="field font-mono"
          placeholder="eden_gg"
        />
        <span className="text-xs text-muted">Your unique handle · lowercase, numbers, _ · first change allowed after 3 months</span>
      </label>
      <label className="block space-y-1.5">
        <span className="cap">Email</span>
        <input name="email" type="email" required autoComplete="email" className="field" />
      </label>
      <label className="block space-y-1.5">
        <span className="cap">Password</span>
        <input name="password" type="password" required minLength={8} autoComplete="new-password" className="field" />
      </label>
      {state.error && <p role="alert" className="text-sm">{state.error}</p>}
      <div className="flex flex-wrap items-center gap-4">
        <SubmitButton pendingText="Creating...">Sign up</SubmitButton>
        <Link href="/login" className="text-sm text-muted hover:text-frost">
          Have an account? Log in
        </Link>
      </div>
    </form>
  );
}
