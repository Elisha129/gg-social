import { GG_PATH } from "@/components/Logo";

/**
 * GG Burst: the double-tap reaction. Pure DOM + Web Animations, no React renders,
 * transform and opacity only. Sequence (about 1.1 s):
 *   ripple at the finger -> two 45° diamond rings -> GG logo pops with overshoot ->
 *   8 shards on 45° lines -> the logo flies into the gg counter and `onLand` fires.
 * `first: false` (already gg'd) plays the ripple and rings only, so repeated taps can't spam.
 */
const EASE = "cubic-bezier(.16,1,.3,1)";
const POP = "cubic-bezier(.34,1.56,.64,1)";

export function reducedMotion() {
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

function el(css: Partial<CSSStyleDeclaration>, parent: HTMLElement) {
  const d = document.createElement("div");
  Object.assign(d.style, css);
  parent.appendChild(d);
  return d;
}

export function ggBurst(x: number, y: number, opts: { first: boolean; target?: HTMLElement | null; onLand?: () => void }) {
  if (reducedMotion()) {
    opts.onLand?.();
    return;
  }
  const root = el({ position: "fixed", left: `${x}px`, top: `${y}px`, width: "0", height: "0", zIndex: "90", pointerEvents: "none" }, document.body);
  root.setAttribute("aria-hidden", "true");
  root.dataset.ggBurst = "";
  const done: Promise<unknown>[] = [];
  const centered = (size: number, css: Partial<CSSStyleDeclaration>) =>
    el({ position: "absolute", left: `${-size / 2}px`, top: `${-size / 2}px`, width: `${size}px`, height: `${size}px`, ...css }, root);

  // 1. Ripple at the finger.
  const ripple = centered(44, { borderRadius: "9999px", border: "1.5px solid rgb(244 242 255 / .7)" });
  done.push(ripple.animate([{ transform: "scale(.3)", opacity: 1 }, { transform: "scale(1.9)", opacity: 0 }], { duration: 380, easing: EASE, fill: "forwards" }).finished);

  // 2. Two diamond rings: Cyan, then Frost.
  ["#19e6ff", "rgb(244 242 255 / .8)"].forEach((c, i) => {
    const ring = centered(opts.first ? 64 : 44, { border: `2px solid ${c}` });
    done.push(
      ring.animate(
        [
          { transform: "rotate(45deg) scale(.2)", opacity: 0.95 },
          { transform: "rotate(45deg) scale(2.3)", opacity: 0 },
        ],
        { duration: 680, delay: i * 90, easing: EASE, fill: "both" },
      ).finished,
    );
  });

  if (!opts.first) {
    Promise.all(done).then(() => root.remove());
    return;
  }

  // 4. Shards on 45° lines.
  const colors = ["#ff2e88", "#19e6ff", "#f4f2ff"];
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    const r = 70 + (i % 3) * 14;
    const s = centered(i % 2 ? 6 : 8, { background: colors[i % 3] });
    done.push(
      s.animate(
        [
          { transform: "translate(0,0) rotate(45deg) scale(1)", opacity: 1 },
          { transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r}px) rotate(45deg) scale(.4)`, opacity: 0 },
        ],
        { duration: 620, delay: 80, easing: EASE, fill: "both" },
      ).finished,
    );
  }

  // 3 + 5. Logo pops, holds, then flies into the counter.
  const logo = centered(84, {});
  logo.innerHTML = `<svg viewBox="30 46 202 168" width="84" height="70" style="display:block;margin-top:7px;filter:drop-shadow(0 8px 24px rgb(255 46 136 / .45))"><path fill-rule="evenodd" fill="#ff2e88" d="${GG_PATH}"/></svg>`;
  const pop = logo.animate(
    [
      { transform: "scale(0) rotate(-14deg)", opacity: 0 },
      { transform: "scale(1.22) rotate(4deg)", opacity: 1, offset: 0.6 },
      { transform: "scale(1) rotate(0deg)", opacity: 1 },
    ],
    { duration: 440, easing: POP, fill: "forwards" },
  );
  pop.finished.then(() => {
    const t = opts.target?.getBoundingClientRect();
    const fly =
      t && t.width
        ? logo.animate(
            [
              { transform: "translate(0,0) scale(1)", opacity: 1 },
              { transform: `translate(${t.left + t.width / 2 - x}px,${t.top + t.height / 2 - y}px) scale(.22)`, opacity: 0.9 },
            ],
            { duration: 520, delay: 140, easing: "cubic-bezier(.55,0,.25,1)", fill: "forwards" },
          )
        : logo.animate([{ opacity: 1 }, { transform: "scale(1.15)", opacity: 0 }], { duration: 300, delay: 160, fill: "forwards" });
    fly.finished.then(() => {
      opts.onLand?.();
      Promise.all(done).then(() => root.remove());
    });
  });
}

/** Small glass toast from the top: "+1 gg to Kira". One at a time. */
export function ggToast(text: string) {
  if (typeof document === "undefined") return;
  document.querySelector("[data-gg-toast]")?.remove();
  const t = document.createElement("div");
  t.dataset.ggToast = "";
  t.setAttribute("role", "status");
  t.className =
    "pointer-events-none fixed left-1/2 top-[calc(env(safe-area-inset-top)+76px)] z-[91] flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 font-display text-[12px] font-black tracking-[0.14em] text-frost uppercase backdrop-blur-xl";
  Object.assign(t.style, { background: "rgb(26 21 48 / .86)", boxShadow: "inset 0 0 0 1px rgb(244 242 255 / .14), 0 18px 40px -16px rgb(8 7 15 / .9)" });
  t.innerHTML = `<svg viewBox="30 46 202 168" width="18" height="15" aria-hidden="true"><path fill-rule="evenodd" fill="#ff2e88" d="${GG_PATH}"/></svg><span></span>`;
  t.querySelector("span")!.textContent = text;
  document.body.appendChild(t);
  const motion = !reducedMotion();
  const enter = t.animate(
    [
      { transform: "translate(-50%,-14px) scale(.96)", opacity: 0 },
      { transform: "translate(-50%,0) scale(1)", opacity: 1 },
    ],
    { duration: motion ? 420 : 1, easing: POP, fill: "forwards" },
  );
  enter.finished.then(() =>
    t
      .animate([{ opacity: 1 }, { opacity: 0, transform: "translate(-50%,-8px)" }], { duration: motion ? 320 : 1, delay: 1500, easing: EASE, fill: "forwards" })
      .finished.then(() => t.remove()),
  );
}
