/** Editorial marquee strip of live stats. Duplicated once for a seamless loop. A null value renders sealed (unranked), never a dash. */
export function Ticker({ items }: { items: { k: string; v: string | null; hot?: boolean }[] }) {
  const row = (
    <div className="flex shrink-0 items-center">
      {/* Only real numbers: a stat we don't have yet is left out, not drawn as a striped placeholder. */}
      {items.filter((it) => it.v != null).map((it, i) => (
        <span key={i} className="flex items-center gap-3 px-6">
          <span className="font-mono text-[11px] tracking-[0.18em] text-muted uppercase">{it.k}</span>
          {it.v == null ? (
            <span className="sealed inline-block h-3 w-14 rounded-full" />
          ) : (
            <span className={`num text-sm ${it.hot ? "text-pink glow-pink" : "text-frost"}`}>{it.v}</span>
          )}
          <span aria-hidden className="ml-3 size-1 rotate-45 bg-violet-hi/70" />
        </span>
      ))}
    </div>
  );
  return (
    <div className="relative overflow-hidden border-y border-line/80 bg-void/40 py-2.5 [mask-image:linear-gradient(90deg,transparent,black_8%,black_92%,transparent)]" aria-hidden>
      <div className="marquee flex w-max">
        {row}
        {row}
      </div>
    </div>
  );
}
