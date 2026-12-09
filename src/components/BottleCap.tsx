import { GameArt } from "./GameArt";
import { PlatformChip } from "./PlatformChip";

/** Rotation shelf patch: crimped metal cap. Games carry their cover art; platforms and player type are enamel. */
export function BottleCap({
  label,
  mark,
  tone = "game",
  sub,
  game,
  cover,
  platform,
}: {
  label: string;
  mark: string;
  tone?: "game" | "platform" | "type";
  sub?: string;
  game?: string;
  cover?: string | null;
  platform?: string | null;
}) {
  const rim = tone === "type" ? "cap-metal-pink" : tone === "platform" ? "cap-metal-cyan" : "cap-metal";
  return (
    <li className="group flex w-[92px] shrink-0 flex-col items-center gap-2.5 text-center">
      <span className={`cap-patch ${rim} grid size-[84px] place-items-center transition-transform duration-300 ease-[var(--ease-out)] group-hover:-translate-y-1.5 group-hover:rotate-[8deg]`} style={{ filter: "drop-shadow(0 10px 14px rgb(8 7 15 / .7))" }}>
        <span className="relative grid size-[64px] place-items-center overflow-hidden rounded-full bg-void" style={{ boxShadow: "inset 0 2px 6px rgb(0 0 0 / .7), 0 0 0 2px rgb(255 255 255 / .25)" }}>
          {game ? (
            <GameArt name={game} cover={cover} className="absolute inset-0 size-full" />
          ) : (
            <span className={`font-display text-[22px] leading-none font-black uppercase ${tone === "type" ? "text-pink glow-pink" : "text-cyan glow-cyan"}`} style={{ fontStretch: "75%" }}>
              {mark}
            </span>
          )}
          <span aria-hidden className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle_at_30%_20%,rgb(255_255_255/.35),transparent_45%)]" />
        </span>
      </span>
      <span className="w-full">
        <span className="block truncate text-[12px] leading-tight font-bold">{label}</span>
        {sub && <span className="block truncate font-mono text-[10px] text-muted">{sub}</span>}
        {platform && <PlatformChip id={platform} className="mt-1" />}
      </span>
    </li>
  );
}

/** Two-letter monogram from a game or platform name: "Counter-Strike 2" -> "CS". */
export function monogram(name: string) {
  const words = name.replace(/[^A-Za-z0-9 ]/g, " ").split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 2);
  return (words[0][0] + (words.find((w, i) => i > 0 && /[A-Za-z]/.test(w[0]))?.[0] ?? words[1][0])).toUpperCase();
}
