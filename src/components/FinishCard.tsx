import Link from "next/link";
import { dismissStep } from "@/app/setup/actions";
import { STEP_LABEL } from "@/lib/setup";
import { OFFICIAL_TOKEN } from "@/lib/official";
import { finishCardState, getProgress } from "@/lib/setup-server";
import { getUserId } from "@/lib/supabase/server";
import type { createClient } from "@/lib/supabase/server";

/**
 * "Finish your card · n of 6" (founder decision b): existing and incomplete players are never forced
 * into setup; this card deep-links into each missing step. A step can be hidden for 7 days.
 */
export async function FinishCard({ supabase, next = "/feed" }: { supabase: Awaited<ReturnType<typeof createClient>>; next?: string }) {
  // The official GG account has no player card to finish.
  const uid = await getUserId();
  if (uid) {
    const { data: who } = await supabase.from("profiles").select("username").eq("id", uid).maybeSingle();
    if (who?.username === OFFICIAL_TOKEN) return null;
  }
  const progress = await getProgress(supabase);
  if (!progress.length) return null;
  const { done, total, missing } = finishCardState(progress);
  if (missing.length === 0) return null;

  return (
    <section data-spot aria-labelledby="finish-h" className="glass reveal relative mb-6 overflow-hidden rounded-[24px] p-5">
      <div aria-hidden className="pointer-events-none absolute -top-16 -right-10 size-48 rounded-full bg-[radial-gradient(closest-side,rgb(255_46_136/.35),transparent)] blur-xl" />
      <div className="relative flex items-center gap-4">
        <div className="relative grid size-14 shrink-0 place-items-center">
          <svg viewBox="0 0 40 40" className="absolute inset-0 -rotate-90" aria-hidden>
            <circle cx="20" cy="20" r="17" fill="none" stroke="rgb(44 37 80)" strokeWidth="4" />
            <circle cx="20" cy="20" r="17" fill="none" stroke="#19e6ff" strokeWidth="4" strokeLinecap="round" strokeDasharray={`${(done / total) * 106.8} 106.8`} />
          </svg>
          <span className="num text-sm text-frost">{done}/{total}</span>
        </div>
        <div className="min-w-0">
          <h2 id="finish-h" className="font-display text-xl leading-tight font-black uppercase" style={{ fontStretch: "80%" }}>
            Finish your card · <span className="text-cyan">{done} of {total}</span>
          </h2>
          <p className="text-sm text-muted">Each step adds a layer to your player card.</p>
        </div>
      </div>
      <ul className="relative mt-4 flex flex-wrap gap-2">
        {missing.map((m) => (
          <li key={m.step} className="flex items-center rounded-full bg-frost/[.06] ring-1 ring-frost/15">
            <Link
              href={`/setup?step=${m.step}&next=${encodeURIComponent(next)}`}
              className="press rounded-full py-2 ps-4 pe-2 font-display text-xs font-black tracking-[0.1em] uppercase hover:text-cyan"
            >
              {STEP_LABEL[m.step]} →
            </Link>
            <form action={dismissStep.bind(null, m.step)}>
              <button aria-label={`Hide ${STEP_LABEL[m.step]} for 7 days`} title="Hide for 7 days" className="press grid size-8 place-items-center rounded-full text-muted hover:text-frost">
                <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
              </button>
            </form>
          </li>
        ))}
      </ul>
    </section>
  );
}
