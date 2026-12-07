import { Logo } from "./Logo";

/** Shown until the Supabase keys are added, so a fresh deploy never crashes. */
export function SetupNotice() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-6 px-4 py-16">
      <Logo className="h-16 w-auto self-start" />
      <div className="panel space-y-3">
        <p className="cap">Setup</p>
        <h1 className="font-display text-2xl font-extrabold">The site is up. It just needs its database.</h1>
        <p className="text-muted">
          Add two environment variables from Supabase (in Vercel, or in <code>.env.local</code>):
        </p>
        <ul className="space-y-1 font-mono text-sm text-cyan">
          <li>NEXT_PUBLIC_SUPABASE_URL</li>
          <li>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</li>
        </ul>
        <p className="text-muted">Step-by-step instructions are in the repository README.</p>
      </div>
    </main>
  );
}
