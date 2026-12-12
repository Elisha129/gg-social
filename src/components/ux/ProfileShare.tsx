"use client";

import QRCode from "qrcode";
import { useEffect, useId, useRef, useState } from "react";
import { ShareCardButton } from "@/app/setup/ShareCard";
import type { CardDraft } from "@/app/setup/LiveCard";

/**
 * Own profile: Share card (the player card as a PNG, one tap) and QR (scan at a LAN, a
 * tournament or a meetup to open this profile).
 */
export function ProfileShare({ draft, path }: { draft: CardDraft | null; path: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [svg, setSvg] = useState<string | null>(null);
  const [url, setUrl] = useState(path);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const full = new URL(path, window.location.origin).toString();
    QRCode.toString(full, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#08070fff", light: "#f4f2ffff" } })
      .then((s) => {
        setSvg(s);
        setUrl(full);
      })
      .catch(() => setSvg(null));
  }, [path]);

  return (
    <>
      {draft && (
        <span className="flex [&_button]:min-h-11 [&_button]:px-5">
          <ShareCardButton draft={draft} />
        </span>
      )}
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        aria-label="Show QR code for your profile"
        className="press inline-flex h-11 items-center justify-center gap-2 rounded-full px-5 font-display text-sm font-black tracking-[0.1em] uppercase ring-1 ring-frost/20 hover:bg-frost/10"
      >
        <svg viewBox="0 0 24 24" className="size-4" aria-hidden fill="currentColor">
          <path d="M3 3h8v8H3zm2 2v4h4V5zm8-2h8v8h-8zm2 2v4h4V5zM3 13h8v8H3zm2 2v4h4v-4zm8-2h2v2h-2zm4 0h4v2h-4zm-4 4h2v4h-2zm4 0h2v2h2v2h-4zm2-2h2v2h-2z" />
        </svg>
        QR
      </button>
      <dialog
        ref={ref}
        aria-labelledby={titleId}
        className="m-auto w-[min(92vw,380px)] rounded-[28px] bg-transparent p-0 text-frost backdrop:bg-void/70 backdrop:backdrop-blur-sm"
        onClick={(e) => e.target === e.currentTarget && ref.current?.close()}
      >
        <div className="glass space-y-4 rounded-[28px] p-6 text-center">
          <h2 id={titleId} className="font-display text-2xl font-black tracking-wide uppercase">
            Scan to scout me
          </h2>
          {svg ? (
            // Trusted: generated locally by the qrcode library from our own URL.
            <div className="mx-auto aspect-square w-full max-w-[260px] overflow-hidden rounded-2xl" dangerouslySetInnerHTML={{ __html: svg }} />
          ) : (
            <div className="mx-auto aspect-square w-full max-w-[260px] rounded-2xl bg-frost/10" />
          )}
          <p className="truncate font-mono text-xs text-muted">{url}</p>
          <div className="flex gap-2">
            <button type="button" onClick={() => ref.current?.close()} className="btn-ghost flex-1">
              Close
            </button>
            <button
              type="button"
              className="btn-primary flex-1"
              onClick={() =>
                navigator.clipboard
                  .writeText(url)
                  .then(() => {
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                  })
                  .catch(() => {})
              }
            >
              {copied ? "Copied" : "Copy link"}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
