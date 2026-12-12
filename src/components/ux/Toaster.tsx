"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { TOAST_EVENT, type ToastInput } from "@/lib/toast";

type Item = ToastInput & { id: number };

/** Bottom toasts above the dock. One at a time: a new toast closes (and commits) the previous one. */
export function Toaster() {
  const [item, setItem] = useState<Item | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const current = useRef<Item | null>(null);
  const seq = useRef(0);
  const router = useRouter();

  // Navigation and refresh requests from non-React code (the background uploader).
  useEffect(() => {
    const nav = (e: Event) => router.push((e as CustomEvent<string>).detail);
    const refresh = () => router.refresh();
    window.addEventListener("gg:navigate", nav);
    window.addEventListener("gg:refresh", refresh);
    return () => {
      window.removeEventListener("gg:navigate", nav);
      window.removeEventListener("gg:refresh", refresh);
    };
  }, [router]);

  useEffect(() => {
    const close = (acted: boolean) => {
      if (timer.current) clearTimeout(timer.current);
      const it = current.current;
      current.current = null;
      setItem(null);
      if (it && !acted) it.onExpire?.();
    };
    const onToast = (e: Event) => {
      const t = (e as CustomEvent<ToastInput>).detail;
      close(false);
      const it = { ...t, id: ++seq.current };
      current.current = it;
      setItem(it);
      timer.current = setTimeout(() => close(false), t.duration ?? 5000);
    };
    // Leaving the page: commit whatever is pending rather than lose it.
    const onHide = () => close(false);
    const onAct = () => {
      current.current?.action?.run();
      close(true);
    };
    window.addEventListener(TOAST_EVENT, onToast);
    window.addEventListener("pagehide", onHide);
    window.addEventListener("gg:toast-act", onAct);
    return () => {
      window.removeEventListener(TOAST_EVENT, onToast);
      window.removeEventListener("pagehide", onHide);
      window.removeEventListener("gg:toast-act", onAct);
    };
  }, []);

  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 z-50 flex justify-center px-3" style={{ bottom: "calc(env(safe-area-inset-bottom) + 92px)" }}>
      {item && (
        <div
          key={item.id}
          role={item.tone === "error" ? "alert" : "status"}
          className={`pointer-events-auto flex w-full max-w-[440px] items-center gap-3 rounded-full py-2 pr-2 pl-5 shadow-[0_20px_50px_-12px_rgb(8_7_15/.9)] ring-1 backdrop-blur-xl ${
            item.tone === "error" ? "bg-[#2a0f1f]/95 ring-pink/40" : "bg-[#120f22]/95 ring-frost/15"
          }`}
          style={{ animation: "rise 220ms var(--ease-out) both" }}
        >
          <span className="min-w-0 flex-1 truncate text-sm text-frost">{item.text}</span>
          {item.action && (
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event("gg:toast-act"))}
              className="press min-h-10 rounded-full bg-frost px-4 font-display text-xs font-black tracking-[0.1em] text-void uppercase"
            >
              {item.action.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
