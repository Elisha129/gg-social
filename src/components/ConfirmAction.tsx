"use client";

import { useState, useTransition } from "react";

/** A destructive button that asks once, inline: "Delete? Yes / Cancel". No browser dialogs. */
export function ConfirmAction({
  action,
  label = "Delete",
  question = "Delete?",
  yes = "Yes, delete",
  className = "h-9 px-2 font-mono text-[11px] tracking-wider text-muted uppercase hover:text-frost",
}: {
  action: () => Promise<unknown>;
  label?: string;
  question?: string;
  yes?: string;
  className?: string;
}) {
  const [asking, setAsking] = useState(false);
  const [pending, start] = useTransition();
  if (!asking)
    return (
      <button type="button" onClick={() => setAsking(true)} className={className}>
        {label}
      </button>
    );
  return (
    <span role="group" aria-label={question} className="inline-flex items-center gap-1.5 text-[12px]">
      <span className="text-frost/85">{question}</span>
      <button
        type="button"
        disabled={pending}
        onClick={() => start(async () => void (await action()))}
        className="rounded-full bg-pink/90 px-2.5 py-1 font-bold text-void hover:bg-pink disabled:opacity-50"
      >
        {pending ? "…" : yes}
      </button>
      <button type="button" onClick={() => setAsking(false)} className="rounded-full px-2.5 py-1 text-muted ring-1 ring-frost/20 hover:text-frost">
        Cancel
      </button>
    </span>
  );
}
