"use client";

import { FormError } from "@/components/ux/FormError";
import { MentionMenu } from "./ux/MentionMenu";
import { useActionState, useEffect, useOptimistic, useRef, useState } from "react";
import { createPost, type FormState } from "@/app/actions";
import type { Game, ProfileLite } from "@/lib/types";
import { tap } from "@/lib/haptics";
import { clearDraft, useDraftField } from "@/lib/drafts";
import { Avatar } from "./Avatar";
import { SubmitButton } from "./SubmitButton";

const MAX = 1000;

/** Inline composer, Threads-style: avatar + growing field; tools appear once you start typing. */
export function PostComposer({
  games,
  me,
  autoFocus = false,
}: {
  games: Pick<Game, "id" | "name">[];
  me: ProfileLite | null;
  autoFocus?: boolean;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const [len, setLen] = useState(0);
  const [open, setOpen] = useState(autoFocus);
  // Optimistic insert: the new post shows right under the composer (top of the feed)
  // while it is sent; the real card from the server replaces it.
  const [sending, addSending] = useOptimistic<{ body: string; game: string | null } | null, { body: string; game: string | null }>(null, (_, p) => p);
  const [state, action] = useActionState(async (prev: FormState, data: FormData) => {
    const body = String(data.get("body") ?? "").trim();
    if (body) {
      const gid = Number(data.get("game_id")) || null;
      addSending({ body, game: games.find((g) => g.id === gid)?.name ?? null });
      tap();
    }
    const res = await createPost(prev, data);
    if (res.ok) {
      clearDraft("feed");
      formRef.current?.reset();
      setLen(0);
      setOpen(false);
    }
    return res;
  }, {} as FormState);

  useEffect(() => {
    if (autoFocus) areaRef.current?.focus();
  }, [autoFocus]);
  useDraftField(areaRef, "feed", (v) => {
    setLen(v.length);
    setOpen(true);
  });

  const left = MAX - len;
  return (
    <>
      <form ref={formRef} action={action} data-spot className="glass flex gap-3.5 rounded-[22px] p-4 sm:p-5" id="compose">
        <Avatar profile={me} />
        <div className="relative min-w-0 flex-1">
          <label htmlFor="body" className="sr-only">
            New post
          </label>
          <textarea
            ref={areaRef}
            id="body"
            name="body"
            required
            maxLength={MAX}
            rows={open ? 3 : 1}
            dir="auto"
            onFocus={() => setOpen(true)}
            onChange={(e) => setLen(e.target.value.length)}
            placeholder="What did you play today?"
            className="w-full resize-none bg-transparent pt-2.5 text-lg text-frost placeholder:text-muted/70 focus:outline-none"
          />
          <MentionMenu field={areaRef} />
          {open && (
            <div className="rise mt-2 flex flex-wrap items-center gap-3 border-t border-frost/10 pt-3">
              <label className="sr-only" htmlFor="game_id">
                Game
              </label>
              <select
                id="game_id"
                name="game_id"
                defaultValue=""
                className="h-9 rounded-full bg-void/50 px-3 font-mono text-xs font-bold tracking-wider text-cyan uppercase ring-1 ring-cyan/30 focus:outline-none"
              >
                <option value="">+ Tag a game</option>
                {games.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
              <span className={`num ms-auto text-xs ${left < 50 ? "text-cyan" : "text-muted"}`} aria-live="polite">
                {left < 200 ? left : ""}
              </span>
              <FormError error={state.error} fix={state.fix} />
              <SubmitButton pendingText="Posting" className="press h-10 rounded-full px-6 font-display text-sm font-black tracking-[0.1em] text-white uppercase shadow-[0_0_24px_rgb(255_46_136/.45)] disabled:opacity-50 [background:linear-gradient(135deg,#ff2e88,#b07bff)]">
                Post
              </SubmitButton>
            </div>
          )}
        </div>
      </form>
      {sending && (
        <article className="glass sending overflow-hidden rounded-[22px]" aria-live="polite">
          <div className="relative flex gap-3.5 p-4 sm:p-5">
            <Avatar profile={me} />
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2">
                <span className="font-display text-[15px] font-extrabold" dir="auto">{me?.display_name ?? "You"}</span>
                <span className="ms-auto font-mono text-xs text-cyan">Posting</span>
              </p>
              <p className="mt-2 text-[15.5px] leading-relaxed break-words whitespace-pre-wrap text-frost/95" dir="auto">
                {sending.body}
              </p>
              {sending.game && <p className="mt-3 font-mono text-[11px] tracking-[0.18em] text-muted uppercase">Playing · {sending.game}</p>}
              <div data-sending-bar className="mt-4 w-full" />
            </div>
          </div>
        </article>
      )}
    </>
  );
}
