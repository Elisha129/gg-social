"use client";

import { useActionState } from "react";
import { setNewPassword, type FormState } from "@/app/actions";
import { SubmitButton } from "@/components/SubmitButton";

export function NewPasswordForm() {
  const [state, action] = useActionState(setNewPassword, {} as FormState);
  return (
    <form action={action} className="space-y-5">
      <label className="block">
        <span className="mb-2 block font-mono text-[11px] font-bold tracking-[0.18em] text-muted uppercase">New password</span>
        <input name="password" type="password" required minLength={8} autoComplete="new-password" className="field-line" />
      </label>
      <label className="block">
        <span className="mb-2 block font-mono text-[11px] font-bold tracking-[0.18em] text-muted uppercase">Type it again</span>
        <input name="confirm" type="password" required minLength={8} autoComplete="new-password" className="field-line" />
      </label>
      {state.error && <p role="alert" className="rounded-2xl bg-pink/10 px-4 py-3 text-sm text-frost ring-1 ring-pink/40">{state.error}</p>}
      <SubmitButton pendingText="Saving..." className="btn-primary w-full">Set new password</SubmitButton>
    </form>
  );
}
