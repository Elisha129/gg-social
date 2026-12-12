"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition } from "react";
import { deletePost } from "@/app/actions";
import { editPost } from "@/app/account/actions";
import { UndoDelete } from "./ux/UndoDelete";

/** Author's own tools on a post: Edit (text posts) and Delete, with Undo instead of a confirm step. */
export function PostOwnerActions({ postId, body, editable }: { postId: number; body: string; editable: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [text, setText] = useState(body);
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const save = () =>
    start(async () => {
      setErr(null);
      const r = await editPost(postId, text);
      if (r.error) setErr(r.error);
      else ref.current?.close();
    });
  return (
    <span className="ms-auto inline-flex items-center">
      {editable && (
        <>
          <button
            type="button"
            onClick={() => {
              setText(body);
              setErr(null);
              ref.current?.showModal();
            }}
            className="h-9 px-2 font-mono text-[11px] tracking-wider text-muted uppercase hover:text-frost"
          >
            Edit
          </button>
          <dialog
            ref={ref}
            aria-labelledby={titleId}
            className="m-auto w-[min(92vw,520px)] rounded-[28px] bg-transparent p-0 text-frost backdrop:bg-void/70 backdrop:backdrop-blur-sm"
            onClick={(e) => e.target === e.currentTarget && ref.current?.close()}
          >
            <div className="glass space-y-4 rounded-[28px] p-6">
              <h2 id={titleId} className="font-display text-2xl font-black tracking-wide uppercase">Edit post</h2>
              <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} rows={5} className="field-line w-full resize-none text-base" dir="auto" aria-label="Post text" />
              <p className="text-right font-mono text-[11px] text-muted">{text.length}/1000</p>
              {err && <p role="alert" className="rounded-full bg-pink/15 px-4 py-2 text-sm text-pink">{err}</p>}
              <div className="flex gap-2">
                <button type="button" onClick={() => ref.current?.close()} className="btn-ghost flex-1">Cancel</button>
                <button type="button" disabled={pending || !text.trim() || text.trim() === body.trim()} onClick={save} className="btn-primary flex-1 disabled:opacity-40">
                  {pending ? "Saving…" : "Save"}
                </button>
              </div>
            </div>
          </dialog>
        </>
      )}
      <UndoDelete action={() => deletePost(postId)} target="article, [data-post-root]" text="Post deleted" afterCommit={() => location.pathname.startsWith("/post/") && router.push("/feed")} />
    </span>
  );
}
