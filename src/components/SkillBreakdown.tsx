import Link from "next/link";
import type { GameScore } from "@/lib/skill";

/**
 * Per-game GG score with persistence (hours) next to it, plus a plain-language
 * explanation of how the score is made. Copy owned by pm-skill-score.
 */
export function SkillBreakdown({ games, persistence, isMe }: { games: GameScore[]; persistence: number | null; isMe: boolean }) {
  if (!games.length) {
    return isMe ? (
      <section data-spot className="glass mt-3 rounded-[28px] p-5">
        <p className="eyebrow">Skill by game</p>
        <p className="mt-2 text-sm text-muted">
          No score yet.{" "}
          <Link href="/settings#steam-h" className="text-frost underline underline-offset-4">
            Link Steam
          </Link>{" "}
          and play at least an hour of a game with achievements.
        </p>
      </section>
    ) : null;
  }
  return (
    <section data-spot className="glass mt-3 rounded-[28px] p-5">
      <div className="flex items-baseline justify-between gap-3">
        <p className="eyebrow">Skill by game</p>
        {persistence != null && (
          <p className="font-mono text-[11px] text-muted">
            Persistence <span className="num text-frost">{Math.round(persistence)}</span>/100
          </p>
        )}
      </div>
      <ul className="mt-4 space-y-3">
        {games.slice(0, 8).map((g) => (
          <li key={g.game_id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5">
            <Link href={`/search?tab=ranks&game_rank=${g.game_id}`} className="truncate text-sm font-semibold hover:text-cyan">
              {g.name}
            </Link>
            <span className="num text-sm text-cyan">{Math.round(g.score)}</span>
            <span className="col-span-2 flex items-center gap-3">
              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-line" aria-hidden>
                <span className="block h-full rounded-full bg-[linear-gradient(90deg,#19e6ff,#b07bff)]" style={{ width: `${Math.min(100, g.score / 10)}%` }} />
              </span>
              <span className="w-28 shrink-0 text-right font-mono text-[10px] tracking-wider text-muted uppercase">
                {g.percentile != null ? `top ${Math.max(0.1, 100 - g.percentile).toFixed(0)}%` : ""}
                {g.player_type ? ` · ${g.player_type === "skilled" ? "SK" : "PS"}` : ""}
              </span>
            </span>
          </li>
        ))}
      </ul>
      <details className="mt-4 text-sm text-muted">
        <summary className="cursor-pointer font-mono text-[11px] tracking-[0.14em] uppercase hover:text-frost">How the GG score works</summary>
        <div className="mt-3 space-y-2 leading-relaxed">
          <p>
            Each game: the achievements you unlocked, where rare ones count much more than common ones, compared with everyone on GG who plays the same
            game. That makes scores comparable across games. Your GG score combines your games and rewards being steady across them.
          </p>
          <p>
            Hours do not raise the score. They are shown as <span className="text-frost">Persistence</span>. <span className="text-cyan">Skilled</span> means
            your score is higher than your hours would predict. <span className="text-cyan">Persistent</span> means you put in more hours than your score
            shows so far.
          </p>
          <p>Model v1. Steam games only for now. It is still being validated, so treat it as a rough guide.</p>
        </div>
      </details>
    </section>
  );
}
