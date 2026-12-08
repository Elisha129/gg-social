"use client";

import { useState } from "react";
import { GG_PATH } from "@/components/Logo";
import { hueOf } from "@/lib/art";
import { avatarMarkDataUri } from "@/lib/avatar-marks";
import { fallbackMark, type CardDraft } from "./LiveCard";

const W = 1080;
const H = 1512;

function loadImage(src: string) {
  return new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

const font = (v: string) => getComputedStyle(document.documentElement).getPropertyValue(v).trim() || "sans-serif";

/** Draws the player card into a 1080 x 1512 PNG (5:7), the same layout as the live card. */
export async function renderCardPng(d: CardDraft): Promise<Blob> {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  const hue = d.main ? hueOf(d.main) : 268;
  const saira = font("--font-saira");
  const mono = font("--font-jetbrains");

  // Card body
  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#2a1f52");
  bg.addColorStop(0.45, "#140f28");
  bg.addColorStop(1, "#1d1540");
  g.fillStyle = bg;
  g.beginPath();
  g.roundRect(0, 0, W, H, 70);
  g.fill();
  const glow = g.createRadialGradient(W * 0.7, 0, 0, W * 0.7, 0, W);
  glow.addColorStop(0, `hsla(${hue}, 90%, 45%, .6)`);
  glow.addColorStop(1, "transparent");
  g.fillStyle = glow;
  g.fillRect(0, 0, W, H);
  // Foil lines
  g.strokeStyle = "rgba(255,255,255,.035)";
  for (let x = -H; x < W; x += 18) {
    g.beginPath();
    g.moveTo(x, H);
    g.lineTo(x + H * 0.6, 0);
    g.stroke();
  }

  // Logo
  g.save();
  g.translate(64, 64);
  g.scale(0.45, 0.45);
  g.translate(-30, -46);
  g.fillStyle = "#FF2E88";
  g.fill(new Path2D(GG_PATH), "evenodd");
  g.restore();
  g.fillStyle = "rgba(244,242,255,.7)";
  g.font = `500 30px ${mono}`;
  g.textAlign = "right";
  g.fillText("PLAYER CARD · S1", W - 64, 110);
  g.textAlign = "left";

  // Avatar
  const av = await loadImage(d.avatar ?? avatarMarkDataUri(fallbackMark(d.token), 512));
  const ax = 64, ay = 200, ar = 130;
  g.save();
  g.beginPath();
  g.arc(ax + ar, ay + ar, ar, 0, Math.PI * 2);
  g.clip();
  if (av) g.drawImage(av, ax, ay, ar * 2, ar * 2);
  else {
    g.fillStyle = "#1a1530";
    g.fill();
  }
  g.restore();
  g.strokeStyle = d.frame?.asset.color ?? "#19E6FF";
  g.lineWidth = 8;
  g.shadowColor = g.strokeStyle as string;
  g.shadowBlur = d.frame ? 30 : 0;
  g.beginPath();
  g.arc(ax + ar, ay + ar, ar + 10, 0, Math.PI * 2);
  g.stroke();
  g.shadowBlur = 0;

  // Name + token
  g.fillStyle = "#F4F2FF";
  g.font = `900 104px ${saira}`;
  const name = (d.display || "Player").toUpperCase();
  g.fillText(name.length > 12 ? name.slice(0, 12) + "…" : name, 360, 330, W - 420);
  g.fillStyle = "#19E6FF";
  g.font = `500 40px ${mono}`;
  g.fillText(`@${d.token}`, 364, 395, W - 420);

  if (d.main) {
    g.fillStyle = "rgba(8,7,15,.55)";
    g.beginPath();
    g.roundRect(64, 520, Math.min(W - 128, 200 + d.main.length * 26), 64, 32);
    g.fill();
    g.font = `700 30px ${mono}`;
    g.fillStyle = "#FF2E88";
    g.fillText("MAIN", 96, 563);
    g.fillStyle = "#F4F2FF";
    g.fillText(d.main.toUpperCase(), 200, 563, W - 300);
  }

  // Score
  g.fillStyle = "rgba(244,242,255,.6)";
  g.font = `500 32px ${mono}`;
  g.fillText("GG SCORE", 64, 1120);
  if (d.rank.kind === "score") {
    g.fillStyle = "#FF2E88";
    g.shadowColor = "#FF2E88";
    g.shadowBlur = 40;
    g.font = `700 300px ${mono}`;
    g.fillText(String(Math.round(d.rank.score)), 50, 1390);
    g.shadowBlur = 0;
    g.font = `700 36px ${mono}`;
    g.fillStyle = d.rank.provisional ? "rgba(244,242,255,.85)" : "#19E6FF";
    const label = d.rank.provisional
      ? "PROVISIONAL · BETA"
      : d.rank.percentile != null
        ? `TOP ${Math.max(0.1, 100 - d.rank.percentile).toFixed(1)}%`
        : "";
    g.fillText(label + (d.rank.type ? `  ·  ${d.rank.type.toUpperCase()}` : ""), 64, 1450);
  } else {
    g.strokeStyle = "rgba(244,242,255,.25)";
    g.lineWidth = 3;
    g.setLineDash([14, 10]);
    g.beginPath();
    g.roundRect(64, 1150, W - 128, 230, 36);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = "rgba(244,242,255,.85)";
    g.font = `700 40px ${mono}`;
    g.textAlign = "center";
    g.fillText("UNRANKED · LINK TO REVEAL", W / 2, 1280);
    g.textAlign = "left";
  }

  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("png"))), "image/png"));
}

/** SHARE CARD: native share sheet with the PNG where supported, otherwise a download. */
export function ShareCardButton({ draft }: { draft: CardDraft }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const run = async () => {
    setBusy(true);
    setNote(null);
    try {
      const blob = await renderCardPng(draft);
      const file = new File([blob], `gg-card-${draft.token || "player"}.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: "My GG player card", text: "Every game. One rank." }).catch(() => {});
      } else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = file.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
        setNote("Saved as PNG.");
      }
    } catch {
      setNote("Could not make the image. Try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <span className="flex flex-1 flex-col">
      <button type="button" onClick={run} disabled={busy} className="btn-ghost w-full">
        {busy ? "Making…" : "Share card"}
      </button>
      {note && <span role="status" className="mt-1 text-center text-xs text-muted">{note}</span>}
    </span>
  );
}
