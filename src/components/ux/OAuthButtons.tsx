"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

/**
 * One-tap sign-in with Google or Discord: no password to make up or remember.
 * Shown only for providers listed in NEXT_PUBLIC_OAUTH_PROVIDERS (e.g. "google,discord") once
 * they are switched on in Supabase (Authentication > Sign In / Providers).
 * New players land in Player Setup, which asks their G TOKEN, birth month/year (13+) and the
 * Terms, the same as the email sign-up.
 */
const ENABLED = (process.env.NEXT_PUBLIC_OAUTH_PROVIDERS ?? "")
  .split(",")
  .map((s) => s.trim().toLowerCase())
  .filter((p): p is "google" | "discord" => p === "google" || p === "discord");

const LABEL = { google: "Google", discord: "Discord" } as const;

export function OAuthButtons({ next = "/feed", verb = "Continue" }: { next?: string; verb?: string }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  if (!ENABLED.length) return null;
  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-2">
        {ENABLED.map((p) => (
          <button
            key={p}
            type="button"
            disabled={Boolean(busy)}
            onClick={async () => {
              setBusy(p);
              setErr(null);
              const { error } = await createClient().auth.signInWithOAuth({
                provider: p,
                options: { redirectTo: `${window.location.origin}/auth/confirm?next=${encodeURIComponent(next)}` },
              });
              if (error) {
                setBusy(null);
                setErr(`${LABEL[p]} sign-in isn't available right now. Use email below.`);
              }
            }}
            className="btn-ghost flex w-full items-center justify-center gap-2 disabled:opacity-50"
          >
            {p === "google" ? (
              <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
                <path fill="#fff" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3z" />
                <path fill="#fff" opacity=".8" d="M12 22c2.7 0 5-.9 6.6-2.5l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22z" />
                <path fill="#fff" opacity=".6" d="M6.4 13.9a6 6 0 0 1 0-3.8V7.5H3.1a10 10 0 0 0 0 9z" />
                <path fill="#fff" opacity=".9" d="M12 6c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.5l3.3 2.6C7.2 7.8 9.4 6 12 6z" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="size-4" aria-hidden fill="currentColor">
                <path d="M19.5 5.3A16 16 0 0 0 15.6 4l-.5 1a15 15 0 0 0-6.2 0l-.5-1a16 16 0 0 0-3.9 1.3C2 9.1 1.4 12.8 1.7 16.4a16 16 0 0 0 4.8 2.4l1-1.6a10 10 0 0 1-1.6-.8l.4-.3a11.5 11.5 0 0 0 11.4 0l.4.3-1.6.8 1 1.6a16 16 0 0 0 4.8-2.4c.4-4.2-.7-7.9-2.8-11.1zM8.7 14.2c-1 0-1.7-.9-1.7-2s.8-2 1.7-2 1.8.9 1.7 2c0 1.1-.8 2-1.7 2zm6.6 0c-1 0-1.7-.9-1.7-2s.8-2 1.7-2 1.8.9 1.7 2c0 1.1-.7 2-1.7 2z" />
              </svg>
            )}
            {busy === p ? "Opening…" : `${verb} with ${LABEL[p]}`}
          </button>
        ))}
      </div>
      {err && <p role="alert" className="text-sm text-pink">{err}</p>}
      <p className="flex items-center gap-3 font-mono text-[11px] tracking-[0.16em] text-muted uppercase">
        <span className="h-px flex-1 bg-line" />
        or with email
        <span className="h-px flex-1 bg-line" />
      </p>
    </div>
  );
}
