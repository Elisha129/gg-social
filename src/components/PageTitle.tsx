/**
 * Compact screen title (headline formula, P1): the 140 px slogan stays on Feed and Profile only.
 * Elsewhere: eyebrow + a 44 px condensed title on mobile, so content starts above the fold,
 * and a 112 px title on desktop.
 */
export function PageTitle({ eyebrow, children, accent }: { eyebrow?: string; children: React.ReactNode; accent?: string }) {
  return (
    <header>
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h1 className="type-poster mt-1.5 text-[44px] sm:mt-2 sm:text-[112px]">
        {children}
        {accent && <span className="text-holo"> {accent}</span>}
      </h1>
    </header>
  );
}
