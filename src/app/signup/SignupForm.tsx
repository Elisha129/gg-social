"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signUp, type FormState } from "@/app/actions";
import { SubmitButton } from "@/components/SubmitButton";

export function SignupForm() {
  const [state, action] = useActionState(signUp, {} as FormState);

  if (state.ok && state.message) {
    return (
      <div role="status" className="space-y-2 border-l-2 border-cyan pl-4">
        <p className="cap text-cyan">Almost there</p>
        <p className="text-lg">{state.message}</p>
        <p className="text-sm text-muted">Open the link on this device, then log in.</p>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-5">
      <label className="block">
        <span className="mb-2 block font-mono text-[11px] font-bold tracking-[0.18em] text-muted uppercase">Display name</span>
        <input name="display_name" required maxLength={40} className="field-line" placeholder="Eden" />
      </label>
      <label className="block">
        <span className="mb-2 block font-mono text-[11px] font-bold tracking-[0.18em] text-muted uppercase">G Token</span>
        <input
          name="username"
          required
          pattern="[a-z0-9_]{3,20}"
          title="3 to 20 characters: lowercase letters, numbers or _"
          autoCapitalize="none"
          className="field-line font-mono"
          placeholder="eden_gg"
        />
        <span className="mt-2 block text-xs text-muted">Your unique handle · lowercase, numbers, _ · first change allowed after 3 months</span>
      </label>
      <label className="block">
        <span className="mb-2 block font-mono text-[11px] font-bold tracking-[0.18em] text-muted uppercase">Email</span>
        <input name="email" type="email" required autoComplete="email" className="field-line" />
      </label>
      <label className="block">
        <span className="mb-2 block font-mono text-[11px] font-bold tracking-[0.18em] text-muted uppercase">Password</span>
        <input name="password" type="password" required minLength={8} autoComplete="new-password" className="field-line" />
      </label>
      {state.error && <p role="alert" className="rounded-2xl bg-pink/10 px-4 py-3 text-sm text-frost ring-1 ring-pink/40">{state.error}</p>}
      <SubmitButton pendingText="Creating..." className="btn-primary w-full">
        Create player card
      </SubmitButton>
      <p className="text-sm text-muted">
        Have an account?{" "}
        <Link href="/login" className="font-bold text-cyan underline-offset-4 hover:underline">
          Log in
        </Link>
      </p>
    </form>
  );
}
