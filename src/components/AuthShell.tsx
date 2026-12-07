import { AuthScene } from "./AuthScene";

/**
 * Split layout for the landing and auth pages: content on the left, live 3D scene on the right.
 * v4: holo headline accent, glowing eyebrow, and an optional glass panel around forms.
 */
export function AuthShell({
  eyebrow,
  title,
  accent,
  lead,
  panel = false,
  scroll = false,
  children,
}: {
  /** Landing: the scene scrolls away with the hero instead of staying pinned. */
  scroll?: boolean;
  eyebrow: string;
  title: React.ReactNode;
  /** Second headline line, rendered in the holo gradient. */
  accent?: React.ReactNode;
  lead?: React.ReactNode;
  /** Wrap children in a glass panel (forms). */
  panel?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={`relative md:min-h-[calc(100svh-10rem)] ${scroll ? "md:flex md:items-center" : ""}`}>
      {/* Glow pooled behind the 3D scene so it reads as lit, not pasted on. */}
      <div aria-hidden className={`pointer-events-none ${scroll ? "absolute -top-24" : "fixed top-0"} right-[-10vw] z-0 hidden h-[90vh] w-[70vw] rounded-full bg-[radial-gradient(closest-side,rgb(255_46_136/.22),rgb(139_61_255/.14)_45%,transparent)] blur-2xl md:block`} />
      {/* Mobile: the scene sits above the content. Desktop: it fills the right side of the screen. */}
      <AuthScene className={`-mx-4 ${scroll ? "h-64" : "h-44"} sm:h-80 md:z-0 md:mx-0 md:w-[58vw] ${scroll ? "md:absolute md:-top-10 md:right-[calc(50%-50vw)] md:h-[calc(100svh-4rem)]" : "md:fixed md:top-16 md:bottom-0 md:right-0 md:h-auto"}`} />
      <div className={`relative z-10 max-w-lg space-y-8 ${scroll ? "md:-mt-16" : "md:pt-6"}`}>
        <div className="space-y-5">
          <p className="flex items-center gap-2.5 font-mono text-xs font-bold tracking-[0.2em] text-cyan uppercase">
            <span className="live-dot size-2 rounded-full bg-cyan shadow-[0_0_12px_#19e6ff]" />
            {eyebrow}
          </p>
          <h1 className="type-poster text-[64px] leading-[0.86] sm:text-[104px]">
            <span className="block">{title}</span>
            {accent && <span className="text-holo block">{accent}</span>}
          </h1>
          {lead && <p className="max-w-md text-lg leading-relaxed text-frost/75">{lead}</p>}
        </div>
        {panel ? (
          <div data-spot className="glass max-w-md rounded-[28px] p-6 shadow-[0_30px_80px_-30px_rgb(139_61_255/.6)] sm:p-8">
            {children}
          </div>
        ) : (
          children
        )}
      </div>
    </div>
  );
}
