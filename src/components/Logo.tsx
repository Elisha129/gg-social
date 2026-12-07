/** The GG logo: a chat bubble with GG cut out of it. Never type "GG" in a font. */
export const GG_PATH =
  "M30 46 L210 46 L232 68 L232 172 L118 172 L76 214 L76 172 L30 172 Z M96 70 L140 70 L135.18 88 L97.18 88 L87.53 124 L107.53 124 L109.67 116 L100.67 116 L104.96 100 L131.96 100 L123.92 130 L108.71 142 L76.71 142 L67.92 130 L80.78 82 Z M161 70 L205 70 L200.18 88 L162.18 88 L152.53 124 L172.53 124 L174.67 116 L165.67 116 L169.96 100 L196.96 100 L188.92 130 L173.71 142 L141.71 142 L132.92 130 L145.78 82 Z";

export function Logo({
  className = "h-8 w-auto",
  color = "#FF2E88",
  title = "GG",
}: {
  className?: string;
  color?: string;
  title?: string;
}) {
  return (
    <svg viewBox="30 46 202 168" className={className} role="img" aria-label={title}>
      <path fillRule="evenodd" d={GG_PATH} fill={color} />
    </svg>
  );
}
