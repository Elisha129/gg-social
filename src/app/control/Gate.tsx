"use client";

import { useActionState } from "react";
import { unlock, type GateState } from "./actions";

export function Gate() {
  const [state, action, pending] = useActionState<GateState, FormData>(unlock, {});
  return (
    <div className="mx-auto grid min-h-[70svh] max-w-md place-items-center">
      <form action={action} data-spot className="glass w-full rounded-[28px] p-8 shadow-[0_30px_80px_-30px_rgb(139_61_255/.6)]">
        <p className="flex items-center gap-2.5 font-mono text-xs font-bold tracking-[0.2em] text-cyan uppercase">
          <span className="live-dot size-2 rounded-full bg-cyan shadow-[0_0_12px_#19e6ff]" />
          Restricted
        </p>
        <h1 className="type-poster mt-3 text-6xl">
          Control <span className="text-holo">room.</span>
        </h1>
        <label className="mt-6 block space-y-2">
          <span className="font-mono text-[11px] tracking-[0.2em] text-muted uppercase">Admin passcode</span>
          <input name="code" type="password" required autoComplete="off" className="field-line w-full" />
        </label>
        {state.error && <p role="alert" className="mt-3 rounded-full bg-pink/15 px-4 py-2 text-sm text-pink">{state.error}</p>}
        <button disabled={pending} className="btn-primary mt-6 w-full">{pending ? "Checking" : "Unlock"}</button>
      </form>
    </div>
  );
}
