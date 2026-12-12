"use client";

import { useActionState } from "react";
import Link from "next/link";
import { requestPro, type ProState } from "@/app/report/actions";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { ProTip } from "@/components/Tips";

const inFuture = (d: Date | null) => Boolean(d && d.getTime() > Date.now());

export type ProRequestInfo = { status: "pending" | "approved" | "rejected"; created_at: string; decided_at: string | null } | null;

/** Ask for the PRO tag (pro players, creators, experts). Admins review it in /control. */
export function ProRequest({ isPro, last }: { isPro: boolean; last: ProRequestInfo }) {
  const [state, action, pending] = useActionState<ProState, FormData>(requestPro, {});
  const waiting = last?.status === "pending" || state.ok;
  const cooldownUntil =
    last?.status === "rejected" && last.decided_at ? new Date(new Date(last.decided_at).getTime() + 30 * 86_400_000) : null;
  const cooling = inFuture(cooldownUntil);

  return (
    <section data-spot data-keywords="pro verified check badge request" className="glass rounded-[28px] p-6 sm:p-7" aria-labelledby="pro-title">
      <p className="eyebrow">PRO tag</p>
      <h2 id="pro-title" className="mt-1 flex items-center gap-2 font-display text-2xl font-black tracking-wide uppercase">
        {isPro ? <>You are PRO <VerifiedBadge /></> : "Get the PRO tag"}
      </h2>
      <ProTip />
      {isPro ? (
        <p className="mt-2 text-sm text-muted">Your PRO tag is live on your profile, posts and GP&apos;s.</p>
      ) : waiting ? (
        <p className="mt-2 text-sm text-muted">
          {state.message ?? "Your request is waiting for review. We usually answer within a few days."}
        </p>
      ) : cooling ? (
        <p className="mt-2 text-sm text-muted">
          Your last request was declined. You can ask again on {cooldownUntil!.toLocaleDateString("en-GB")}.
        </p>
      ) : (
        <form action={action} className="mt-4 space-y-4">
          <p className="text-sm text-muted">
            For pro players, content creators and game experts. Tell us who you are and add a link that proves it
            (a team page, tournament result, channel or press piece).
          </p>
          <label className="block space-y-1.5">
            <span className="font-mono text-[11px] tracking-[0.15em] text-muted uppercase">Why you</span>
            <textarea name="reason" required minLength={20} maxLength={500} rows={3} className="field-line w-full resize-none" />
          </label>
          <label className="block space-y-1.5">
            <span className="font-mono text-[11px] tracking-[0.15em] text-muted uppercase">Proof link</span>
            <input name="link" type="url" required pattern="https://.+" maxLength={300} placeholder="https://" className="field-line w-full" />
          </label>
          {state.error && <p role="alert" className="rounded-full bg-pink/15 px-4 py-2 text-sm text-pink">{state.error}</p>}
          <div className="flex flex-wrap items-center gap-4">
            <button disabled={pending} className="btn-primary">{pending ? "Sending" : "Send request"}</button>
            <Link href="/guidelines" className="text-sm text-muted hover:text-frost">Community guidelines</Link>
          </div>
        </form>
      )}
    </section>
  );
}
