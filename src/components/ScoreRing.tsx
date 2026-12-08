/** Circular gauge: arc = percentile, holo gradient stroke, tick marks, the score in the middle. */
export function ScoreRing({ score, percentile, size = 220, children }: { score: number | null; percentile: number | null; size?: number; children?: React.ReactNode }) {
  const p = Math.max(0, Math.min(1, (percentile ?? 0) / 100));
  const R = 90;
  const C = 2 * Math.PI * R;
  const arc = 0.78; // 280° sweep
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 220 220" className="absolute inset-0 size-full -rotate-[230deg]" aria-hidden>
        <defs>
          <linearGradient id="ringgrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#19e6ff" />
            <stop offset="0.5" stopColor="#b07bff" />
            <stop offset="1" stopColor="#ff2e88" />
          </linearGradient>
          <filter id="ringglow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="4" />
          </filter>
        </defs>
        <circle cx="110" cy="110" r={R} fill="none" stroke="rgb(44 37 80 / .9)" strokeWidth="10" strokeDasharray={`${C * arc} ${C}`} strokeLinecap="round" />
        {score != null && (
          <>
            <circle cx="110" cy="110" r={R} fill="none" stroke="url(#ringgrad)" strokeWidth="10" strokeDasharray={`${C * arc * p} ${C}`} strokeLinecap="round" filter="url(#ringglow)" opacity=".7" />
            <circle cx="110" cy="110" r={R} fill="none" stroke="url(#ringgrad)" strokeWidth="10" strokeDasharray={`${C * arc * p} ${C}`} strokeLinecap="round" />
          </>
        )}
        {Array.from({ length: 29 }, (_, i) => {
          const a = (i / 28) * arc * 2 * Math.PI;
          return <line key={i} x1={110 + 74 * Math.cos(a)} y1={110 + 74 * Math.sin(a)} x2={110 + (i % 7 === 0 ? 66 : 70) * Math.cos(a)} y2={110 + (i % 7 === 0 ? 66 : 70) * Math.sin(a)} stroke="rgb(167 161 199 / .45)" strokeWidth="1" />;
        })}
      </svg>
      <div className="relative text-center">{children}</div>
    </div>
  );
}
