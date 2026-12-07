/** Blue check, granted by admins only. Cut-corner shield in Laser Cyan. */
export function VerifiedBadge({ className = "inline-block size-4 align-[-2px]" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} role="img" aria-label="Verified">
      <path d="M2 1h9l3 3v11H2z" fill="#19E6FF" />
      <path d="M4.5 8.2l2.3 2.3 4.7-4.8" fill="none" stroke="#08070F" strokeWidth="1.8" />
    </svg>
  );
}
