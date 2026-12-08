import { compact, num } from "@/lib/format";

const day = (iso: string) => new Date(iso + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" });

/**
 * 14-day column chart for one series. Thin cyan columns with 4px rounded tops on a recessive
 * baseline, the last day highlighted, a native tooltip (title) on every column and a hidden table for screen readers.
 */
export function DailyBars({ label, values, days }: { label: string; values: number[]; days: string[] }) {
  const max = Math.max(1, ...values);
  const total = values.reduce((a, b) => a + b, 0);
  return (
    <figure className="min-w-0">
      <figcaption className="flex items-baseline justify-between gap-2">
        <span className="font-mono text-[10px] tracking-[0.15em] text-muted uppercase">{label} · 14d</span>
        <span className="num text-sm text-frost">{compact(total)}</span>
      </figcaption>
      <div className="mt-2 flex h-16 items-end gap-[2px] border-b border-frost/15" aria-hidden>
        {values.map((v, i) => (
          <div key={days[i] ?? i} title={`${days[i] ? day(days[i]) : ""}: ${num(v)}`} className="group relative flex h-full flex-1 items-end">
            <div
              className={`w-full rounded-t-[4px] ${i === values.length - 1 ? "bg-cyan shadow-[0_0_10px_rgb(25_230_255/.6)]" : "bg-cyan/45 group-hover:bg-cyan/80"}`}
              style={{ height: v ? `${Math.max(6, (v / max) * 100)}%` : "2px" }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between font-mono text-[9px] text-muted/80" aria-hidden>
        <span>{days[0] ? day(days[0]) : ""}</span>
        <span>Today</span>
      </div>
      <table className="sr-only">
        <caption>{label}, last 14 days</caption>
        <tbody>
          {values.map((v, i) => (
            <tr key={days[i] ?? i}>
              <th scope="row">{days[i] ?? i}</th>
              <td>{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

/** Horizontal bars for a few named magnitudes (one hue, labels and values printed, no legend needed). */
export function NamedBars({ rows, suffix = "" }: { rows: { label: string; value: number }[]; suffix?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <dl className="grid gap-2.5">
      {rows.map((r) => (
        <div key={r.label} className="grid grid-cols-[6.5rem_1fr_auto] items-center gap-3">
          <dt className="truncate font-mono text-[10px] tracking-[0.15em] text-muted uppercase">{r.label}</dt>
          <div className="h-2 rounded-full bg-frost/[.06]" aria-hidden>
            <div className="h-full rounded-full bg-cyan shadow-[0_0_10px_rgb(25_230_255/.45)]" style={{ width: `${r.value ? Math.max(2, (r.value / max) * 100) : 0}%` }} />
          </div>
          <dd className="num min-w-12 text-right text-sm text-frost">{num(r.value)}{suffix}</dd>
        </div>
      ))}
    </dl>
  );
}
