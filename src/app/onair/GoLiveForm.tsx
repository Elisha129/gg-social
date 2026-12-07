"use client";

import { useActionState } from "react";
import { goOnAir, type FormState } from "@/app/actions";

export function GoLiveForm({ url, title }: { url: string; title: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(goOnAir, {});
  return (
    <form action={action} className="space-y-5">
      <label className="block space-y-2">
        <span className="font-mono text-[11px] tracking-[0.2em] text-muted uppercase">Stream link</span>
        <input name="url" type="url" required defaultValue={url} placeholder="https://twitch.tv/yourname" className="field-line w-full" />
        <span className="block text-xs text-muted">Twitch, YouTube or Kick. For YouTube, paste the link of the live video.</span>
      </label>
      <label className="block space-y-2">
        <span className="font-mono text-[11px] tracking-[0.2em] text-muted uppercase">What are you playing</span>
        <input name="title" maxLength={80} defaultValue={title} placeholder="Ranked grind to Immortal" className="field-line w-full" />
      </label>
      {state.error && <p role="alert" className="rounded-full bg-pink/15 px-4 py-2 text-sm text-pink">{state.error}</p>}
      <button disabled={pending} className="btn-primary w-full sm:w-auto">
        {pending ? "Going live" : "Go on air"}
      </button>
    </form>
  );
}
