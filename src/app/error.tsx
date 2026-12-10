"use client";

import Link from "next/link";
import { useEffect } from "react";

/** Branded fallback for unexpected errors: you're still logged in, try again or go to the feed. */
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const digest = (error as { digest?: string } | null)?.digest;
  return (
    <section role="alert" className="glass mx-auto mt-10 max-w-lg rounded-[28px] p-8">
      <p className="font-mono text-xs font-bold tracking-[0.2em] text-cyan uppercase">Lag spike</p>
      <h1 className="type-poster mt-3 text-5xl">Something broke.</h1>
      <p className="mt-4 text-frost/90">Nothing you did. You&apos;re still logged in and nothing was lost. Try again, or head back to the feed.</p>
      {digest && <p className="mt-2 font-mono text-xs text-muted">Error: {digest}</p>}
      <div className="mt-6 flex flex-wrap gap-2">
        <Link href="/feed" className="btn-ghost flex-1">Go to feed</Link>
        <button type="button" onClick={() => retry()} className="btn-primary flex-1">Try again</button>
      </div>
    </section>
  );
}
