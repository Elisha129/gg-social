import Link from "next/link";

/** Game label on content: quiet mono text with a Cyan square, links to FIND for that game. */
export function GameTag({ game, className = "" }: { game: { id: number; name: string }; className?: string }) {
  return (
    <Link
      href={`/search?game=${game.id}`}
      className={`inline-flex max-w-full items-center gap-1.5 font-mono text-[11px] font-bold tracking-[0.08em] text-cyan uppercase hover:text-frost ${className}`}
    >
      <span aria-hidden className="size-1.5 shrink-0 bg-cyan" />
      <span className="truncate">{game.name}</span>
    </Link>
  );
}
