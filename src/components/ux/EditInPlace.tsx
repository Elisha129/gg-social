"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { saveProfileField } from "@/app/ux/actions";
import { toast } from "@/lib/toast";

/**
 * "Edit in place": fix your name or bio right on your card, no trip to Settings.
 * Enter saves (Shift+Enter = new line in the bio), Esc cancels.
 */
export function EditInPlace({
  field,
  value,
  children,
  emptyLabel,
}: {
  field: "display_name" | "bio";
  value: string;
  children?: React.ReactNode;
  emptyLabel?: string;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [pending, start] = useTransition();
  const ref = useRef<HTMLTextAreaElement & HTMLInputElement>(null);
  const max = field === "bio" ? 280 : 40;

  const save = () => {
    const v = ref.current?.value ?? "";
    if (v.trim() === value.trim()) return setEditing(false);
    start(async () => {
      const r = await saveProfileField(field, v);
      if (r.error) return toast({ text: r.error, tone: "error" });
      setEditing(false);
      toast({ text: field === "bio" ? "Bio saved" : "Name saved" });
      router.refresh();
    });
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") setEditing(false);
    if (e.key === "Enter" && !(field === "bio" && e.shiftKey)) {
      e.preventDefault();
      save();
    }
  };

  if (editing) {
    const common = {
      ref,
      defaultValue: value,
      maxLength: max,
      autoFocus: true,
      dir: "auto" as const,
      onKeyDown: onKey,
      "aria-label": field === "bio" ? "Bio" : "Display name",
      className: "field-line w-full text-base",
    };
    return (
      <span className="flex w-full flex-wrap items-center gap-2">
        {field === "bio" ? <textarea {...common} rows={3} /> : <input {...common} />}
        <button type="button" onClick={save} disabled={pending} className="btn-primary min-h-9 px-4 text-xs">
          {pending ? "Saving" : "Save"}
        </button>
        <button type="button" onClick={() => setEditing(false)} className="font-mono text-xs text-muted uppercase hover:text-frost">
          Cancel
        </button>
      </span>
    );
  }
  return (
    <span className="group/eip inline-flex max-w-full min-w-0 items-center gap-2">
      {value ? children : <span className="text-sm text-muted">{emptyLabel}</span>}
      <button
        type="button"
        onClick={() => setEditing(true)}
        aria-label={field === "bio" ? (value ? "Edit bio" : "Add a bio") : "Edit name"}
        className="grid size-8 shrink-0 place-items-center rounded-full text-muted opacity-70 hover:bg-raised hover:text-frost group-hover/eip:opacity-100"
      >
        <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
          <path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" fill="none" stroke="currentColor" strokeWidth="2" />
        </svg>
      </button>
    </span>
  );
}
