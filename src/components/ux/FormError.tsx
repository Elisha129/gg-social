"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Fix } from "@/lib/errors";

const BTN = "press inline-flex min-h-9 shrink-0 items-center rounded-full bg-frost px-4 font-display text-[11px] font-black tracking-[0.1em] text-void uppercase";

/**
 * A form error that says what to do and offers the fix: Try again (re-submits the same form),
 * Log in (comes back here after), House rules, Settings, Link Steam.
 */
export function FormError({ error, fix, className = "" }: { error?: string; fix?: Fix; className?: string }) {
  const path = usePathname();
  if (!error) return null;
  return (
    <div role="alert" className={`flex w-full flex-wrap items-center gap-3 rounded-2xl bg-pink/10 px-4 py-2.5 text-sm text-frost ring-1 ring-pink/40 ${className}`}>
      <span className="min-w-0 flex-1">{error}</span>
      {fix === "retry" && (
        <button type="submit" className={BTN}>
          Try again
        </button>
      )}
      {fix === "login" && (
        <Link href={`/login?next=${encodeURIComponent(path)}`} className={BTN}>
          Log in
        </Link>
      )}
      {fix === "guidelines" && (
        <Link href="/guidelines" className={BTN}>
          House rules
        </Link>
      )}
      {fix === "settings" && (
        <Link href="/settings" className={BTN}>
          Settings
        </Link>
      )}
      {fix === "steam" && (
        <Link href="/settings#steam-h" className={BTN}>
          Link Steam
        </Link>
      )}
    </div>
  );
}
