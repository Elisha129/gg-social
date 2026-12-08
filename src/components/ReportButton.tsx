"use client";

import { useActionState, useId, useRef } from "react";
import Link from "next/link";
import { reportContent, type ReportState } from "@/app/report/actions";
import { REPORT_CATEGORIES, type ReportTarget } from "@/app/report/categories";

const NOUN: Record<ReportTarget, string> = { post: "POST", gp: "GP", story: "story", comment: "reply", profile: "player", question: "question", answer: "answer" };

/**
 * Report: opens a small dialog with a reason and an optional note, then creates a moderation flag
 * for admins. Works for posts, GP's, stories, comments, profiles and Ask an Expert questions and answers.
 */
export function ReportButton({
  type,
  id,
  variant = "text",
  onOpenChange,
}: {
  type: ReportTarget;
  id: string | number;
  variant?: "text" | "rail" | "pill";
  /** Told when the dialog opens and closes (the story viewer pauses while it is open). */
  onOpenChange?: (open: boolean) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [state, action, pending] = useActionState<ReportState, FormData>(reportContent, {});
  const open = () => {
    ref.current?.showModal();
    onOpenChange?.(true);
  };
  const close = () => ref.current?.close();

  const trigger =
    variant === "rail" ? (
      <button type="button" onClick={open} className="press flex flex-col items-center gap-1" aria-label={`Report this ${NOUN[type]}`}>
        <span className="grid size-[52px] place-items-center rounded-full bg-void/45 backdrop-blur-md" style={{ boxShadow: "inset 0 0 0 1px rgb(244 242 255 / .22)" }}>
          <svg viewBox="0 0 24 24" className="size-5 text-frost" aria-hidden>
            <path d="M5 21V4h11l-1.5 4L16 12H5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="miter" />
          </svg>
        </span>
        <span className="font-mono text-[10px] tracking-wider text-frost/80 uppercase">Report</span>
      </button>
    ) : variant === "pill" ? (
      <button type="button" onClick={open} className="press inline-flex h-11 items-center justify-center rounded-full px-5 font-display text-xs font-black tracking-[0.1em] text-muted uppercase ring-1 ring-frost/15 hover:text-frost">
        Report
      </button>
    ) : (
      <button type="button" onClick={open} className="h-9 px-2 font-mono text-[11px] tracking-wider text-muted uppercase hover:text-frost">
        Report
      </button>
    );

  return (
    <>
      {trigger}
      <dialog
        ref={ref}
        onClose={() => onOpenChange?.(false)}
        aria-labelledby={titleId}
        className="m-auto w-[min(92vw,440px)] rounded-[28px] bg-transparent p-0 text-frost backdrop:bg-void/70 backdrop:backdrop-blur-sm"
        onClick={(e) => e.target === e.currentTarget && close()}
      >
        <div className="glass rounded-[28px] p-6 sm:p-7">
          {state.ok ? (
            <div className="space-y-4">
              <p className="eyebrow text-cyan">Report sent</p>
              <p className="text-frost/90">{state.message}</p>
              <p className="text-sm text-muted">
                See our <Link href="/guidelines" className="text-frost underline">community guidelines</Link>.
              </p>
              <button type="button" onClick={close} className="btn-primary w-full">Done</button>
            </div>
          ) : (
            <form action={action} className="space-y-4">
              <input type="hidden" name="type" value={type} />
              <input type="hidden" name="id" value={String(id)} />
              <div>
                <p className="eyebrow">Report</p>
                <h2 id={titleId} className="mt-1 font-display text-2xl font-black tracking-wide uppercase">What is wrong with this {NOUN[type]}?</h2>
              </div>
              <fieldset className="grid gap-1.5">
                <legend className="sr-only">Reason</legend>
                {REPORT_CATEGORIES.map((c) => (
                  <label key={c.id} className="flex cursor-pointer items-center gap-3 rounded-2xl px-3 py-2 ring-1 ring-frost/10 hover:bg-raised has-[:checked]:bg-cyan/10 has-[:checked]:ring-cyan/50">
                    <input type="radio" name="category" value={c.id} required className="accent-[#19e6ff]" />
                    <span className="text-sm">{c.label}</span>
                  </label>
                ))}
              </fieldset>
              <label className="block space-y-1.5">
                <span className="font-mono text-[11px] tracking-[0.15em] text-muted uppercase">Anything to add? (optional)</span>
                <textarea name="note" maxLength={500} rows={2} className="field-line w-full resize-none text-base" />
              </label>
              {state.error && <p role="alert" className="rounded-full bg-pink/15 px-4 py-2 text-sm text-pink">{state.error}</p>}
              <div className="flex gap-2">
                <button type="button" onClick={close} className="btn-ghost flex-1">Cancel</button>
                <button disabled={pending} className="btn-primary flex-1">{pending ? "Sending" : "Send report"}</button>
              </div>
            </form>
          )}
        </div>
      </dialog>
    </>
  );
}
