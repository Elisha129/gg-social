"use client";

import { tap } from "@/lib/haptics";
import { ggToast } from "./gg/burst";

/**
 * Share a post or GP: the system share sheet where there is one (phones), otherwise
 * copy the link and confirm with the small top toast.
 */
export function ShareButton({ postId, title, variant = "row" }: { postId: number; title: string; variant?: "row" | "rail" }) {
  const share = async () => {
    const url = `${window.location.origin}/post/${postId}`;
    tap(8);
    if (navigator.share) {
      await navigator.share({ url, title: "GG", text: title.slice(0, 120) }).catch(() => {});
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      ggToast("Link copied");
    } catch {
      window.prompt("Copy this link", url);
    }
  };

  const icon = (
    <svg viewBox="0 0 24 24" className={variant === "rail" ? "size-[22px]" : "size-4"} aria-hidden>
      <path d="M12 3v12M7 8l5-5 5 5M5 13v8h14v-8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="miter" strokeLinecap="square" />
    </svg>
  );

  if (variant === "rail") {
    return (
      <button type="button" onClick={share} aria-label="Share" className="press group flex w-full flex-col items-center gap-1 py-2.5 text-frost hover:text-white">
        {icon}
        <span className="font-mono text-[10px] tracking-wider text-frost/85 uppercase">Share</span>
      </button>
    );
  }
  return (
    <button type="button" onClick={share} aria-label="Share" className="press inline-flex h-9 items-center gap-2 rounded-full px-3 text-[13px] text-muted hover:bg-raised hover:text-frost">
      {icon}
      <span className="font-display font-extrabold tracking-wide uppercase max-sm:sr-only">Share</span>
    </button>
  );
}
