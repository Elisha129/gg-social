import { AuthScene } from "./AuthScene";

/** Split layout for the landing and auth pages: content on the left, live 3D scene on the right. */
export function AuthShell({
  eyebrow,
  title,
  lead,
  children,
}: {
  eyebrow: string;
  title: React.ReactNode;
  lead?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="relative md:min-h-[calc(100svh-10rem)]">
      {/* Mobile: the scene sits above the content. Desktop: it fills the right side of the screen. */}
      <AuthScene className="-mx-4 h-64 sm:h-80 md:fixed md:top-16 md:bottom-0 md:right-0 md:z-0 md:mx-0 md:h-auto md:w-[58vw]" />
      <div className="relative z-10 max-w-md space-y-8 md:pt-6">
        <div className="space-y-4">
          <p className="cap text-cyan">{eyebrow}</p>
          <h1 className="type-poster text-6xl sm:text-7xl">{title}</h1>
          {lead && <p className="max-w-sm text-lg text-muted">{lead}</p>}
        </div>
        {children}
      </div>
    </div>
  );
}
