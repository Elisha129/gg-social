"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { reorderRotation } from "@/app/ux/actions";
import { toast } from "@/lib/toast";

type G = { id: number; name: string };

/**
 * "Reorder Rotation": drag (or use the arrows) to put the games you care about first on your shelf.
 */
export function RotationReorder({ games }: { games: G[] }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [list, setList] = useState(games);
  const [drag, setDrag] = useState<number | null>(null);
  const [pending, start] = useTransition();
  if (games.length < 2) return null;

  const move = (from: number, to: number) =>
    setList((l) => {
      if (to < 0 || to >= l.length) return l;
      const n = [...l];
      const [x] = n.splice(from, 1);
      n.splice(to, 0, x);
      return n;
    });

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setList(games);
          dialog.current?.showModal();
        }}
        className="eyebrow hover:text-frost"
      >
        Reorder
      </button>
      <dialog ref={dialog} aria-label="Reorder your Rotation" className="glass m-auto w-[min(92vw,420px)] rounded-[28px] p-5 text-frost backdrop:bg-void/70">
        <p className="eyebrow">Rotation</p>
        <h2 className="type-title mt-1 text-3xl">Put your best first</h2>
        <p className="mt-1 text-sm text-muted">Drag a game, or use the arrows.</p>
        <ol className="mt-4 max-h-[50vh] space-y-1.5 overflow-y-auto">
          {list.map((g, i) => (
            <li
              key={g.id}
              draggable
              onDragStart={() => setDrag(i)}
              onDragOver={(e) => {
                e.preventDefault();
                if (drag != null && drag !== i) {
                  move(drag, i);
                  setDrag(i);
                }
              }}
              onDragEnd={() => setDrag(null)}
              className={`flex cursor-grab items-center gap-3 rounded-2xl bg-void/40 px-3 py-2 ring-1 ${drag === i ? "ring-cyan" : "ring-frost/10"}`}
            >
              <span aria-hidden className="font-mono text-xs text-muted">{String(i + 1).padStart(2, "0")}</span>
              <span className="min-w-0 flex-1 truncate">{g.name}</span>
              <button type="button" onClick={() => move(i, i - 1)} disabled={i === 0} aria-label={`Move ${g.name} up`} className="grid size-8 place-items-center rounded-full hover:bg-raised disabled:opacity-30">
                ↑
              </button>
              <button type="button" onClick={() => move(i, i + 1)} disabled={i === list.length - 1} aria-label={`Move ${g.name} down`} className="grid size-8 place-items-center rounded-full hover:bg-raised disabled:opacity-30">
                ↓
              </button>
            </li>
          ))}
        </ol>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={() => dialog.current?.close()} className="btn-ghost min-h-10 px-4 text-xs">
            Cancel
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await reorderRotation(list.map((g) => g.id));
                if (r.error) return toast({ text: r.error, tone: "error" });
                dialog.current?.close();
                toast({ text: "Rotation saved" });
                router.refresh();
              })
            }
            className="btn-primary min-h-10 px-5 text-xs"
          >
            {pending ? "Saving" : "Save order"}
          </button>
        </div>
      </dialog>
    </>
  );
}
