/** PRO tag: the admin-granted check (DB column is_verified). A small Cyan tag, not a blue tick. */
export function VerifiedBadge({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex h-[18px] shrink-0 items-center bg-cyan px-1.5 font-mono text-[10px] leading-none font-extrabold tracking-[0.12em] text-void ${className}`}
      style={{ clipPath: "polygon(0 0, calc(100% - 5px) 0, 100% 5px, 100% 100%, 0 100%)" }}
      title="PRO: verified player"
    >
      PRO
    </span>
  );
}
