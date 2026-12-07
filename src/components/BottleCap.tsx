/** Rotation shelf patch: crimped round cap with a monogram/icon and a small label under it. */
export function BottleCap({
  label,
  mark,
  tone = "game",
  sub,
}: {
  label: string;
  mark: string;
  tone?: "game" | "platform" | "type";
  sub?: string;
}) {
  const face =
    tone === "type"
      ? "bg-cyan text-void"
      : tone === "platform"
        ? "bg-frost text-void"
        : "bg-raised text-frost";
  return (
    <li className="flex w-[76px] shrink-0 flex-col items-center gap-2 text-center">
      <span className="cap-patch grid size-[68px] place-items-center bg-line-hi">
        <span className={`cap-patch grid size-[62px] place-items-center ${face}`}>
          <span className="grid size-[48px] place-items-center rounded-full" style={{ boxShadow: "inset 0 0 0 1px rgb(8 7 15 / .18)" }}>
            <span className="font-display text-[19px] leading-none font-black uppercase" style={{ fontStretch: "75%" }}>
              {mark}
            </span>
          </span>
        </span>
      </span>
      <span className="w-full">
        <span className="block truncate text-[11px] leading-tight font-bold">{label}</span>
        {sub && <span className="block truncate font-mono text-[10px] text-muted">{sub}</span>}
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
