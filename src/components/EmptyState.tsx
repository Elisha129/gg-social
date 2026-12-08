import Link from "next/link";

const GLYPH = {
  feed: <path d="M5 7h14M5 12h14M5 17h9" />,
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="5.5" />
      <path d="M15 15l5 5" />
    </>
  ),
  pings: <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5h4" />,
  gp: <path d="M8 5.5v13l11-6.5z" />,
  drop: <path d="M12 3.5l7 4v9l-7 4-7-4v-9zM12 3.5v17M5 7.5l7 4 7-4" />,
  match: <path d="M4 17l6-6 4 4 6-8M14 7h6v6" />,
  ask: <path d="M4 5h16v11h-9l-5 4v-4H4zM10 9a2 2 0 1 1 3 1.7c-.6.4-1 .8-1 1.3" />,
  post: <path d="M5 19l1-4L16 5l3 3L9 18zM14 7l3 3" />,
} as const;

export type EmptyIcon = keyof typeof GLYPH;

/**
 * Empty-state kit: every list that can be empty uses this. One title, one plain line,
 * at most one action (Frost). A sealed cap carries the glyph, so empty still looks like GG.
 */
export function EmptyState({
  title,
  body,
  action,
  icon = "feed",
  compact = false,
  className = "",
}: {
  title: string;
  body: React.ReactNode;
  action?: { href: string; label: string };
  icon?: EmptyIcon;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div
      data-spot
      role="status"
      className={`glass flex flex-col items-center rounded-[28px] text-center ${compact ? "gap-3 px-5 py-6 sm:flex-row sm:text-left" : "gap-4 px-6 py-10 sm:py-12"} ${className}`}
    >
      <span className={`cap-patch cap-metal grid shrink-0 place-items-center ${compact ? "size-14" : "size-20"}`} aria-hidden>
        <span className={`grid place-items-center rounded-full bg-void ${compact ? "size-10" : "size-14"}`} style={{ boxShadow: "inset 0 3px 10px rgb(0 0 0 / .8)" }}>
          <svg viewBox="0 0 24 24" className={`${compact ? "size-5" : "size-6"} text-cyan`} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
            {GLYPH[icon]}
          </svg>
        </span>
      </span>
      <div className={`min-w-0 ${compact ? "flex-1" : ""}`}>
        <p className={`type-title ${compact ? "text-2xl" : "text-3xl sm:text-4xl"}`}>{title}</p>
        <p className={`mt-1.5 text-sm text-muted ${compact ? "" : "mx-auto max-w-sm"}`}>{body}</p>
      </div>
      {action && (
        <Link
          href={action.href}
          className="press inline-flex h-11 shrink-0 items-center rounded-full bg-frost px-6 font-display text-xs font-black tracking-[0.1em] text-void uppercase shadow-[0_0_24px_rgb(244_242_255/.2)] hover:bg-white"
        >
          {action.label}
        </Link>
      )}
    </div>
  );
}
