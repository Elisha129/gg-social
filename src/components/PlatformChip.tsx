import { PLATFORM_COLOR } from "@/lib/setup";

export const PLATFORM_SHORT: Record<string, string> = {
  steam: "Steam",
  playstation: "PS",
  xbox: "Xbox",
  nintendo: "Switch",
  epic: "Epic",
  battlenet: "B.net",
  riot: "Riot",
  mobile: "Mobile",
};

/** Small platform tag (game + platform pairs everywhere a game is shown). */
export function PlatformChip({ id, className = "", dim = false }: { id: string; className?: string; dim?: boolean }) {
  const c = PLATFORM_COLOR[id] ?? "#19e6ff";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full bg-void/80 px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-[0.08em] uppercase ring-1 backdrop-blur-sm ${dim ? "opacity-60" : ""} ${className}`}
      style={{ color: c, ["--tw-ring-color" as string]: `${c}55` }}
    >
      <span aria-hidden className="size-1.5 rounded-full" style={{ background: c }} />
      {PLATFORM_SHORT[id] ?? id}
    </span>
  );
}
