// Perf bench (P1 speed squad). Needs a signed-in test player on the target Supabase:
// GG_BENCH_EMAIL=... GG_BENCH_PASSWORD=... node bench.js <label> [runs] [soft]
// Run against `next start -p 3303`; see p1-speed-handoff.md for the delay-proxy setup.
// Usage: node bench.js <label> [runs]
const { chromium, devices } = require("playwright");
const BASE = "http://localhost:3303";
const label = process.argv[2] || "run";
const RUNS = Number(process.argv[3] || 5);
const ONLY_SOFT = process.argv[4] === "soft";
const ROUTES = ["/feed", "/u/nova_strike", "/gps", "/match", "/search", "/pings", "/locker", "/ask"];
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

async function login(ctx) {
  const p = await ctx.newPage();
  await p.goto(BASE + "/login");
  await p.fill('input[name="email"]', process.env.GG_BENCH_EMAIL);
  await p.fill('input[name="password"]', process.env.GG_BENCH_PASSWORD);
  await Promise.all([p.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30000 }), p.click('form button[type="submit"]')]);
  await p.close();
}

async function hardLoad(page, route) {
  await page.addInitScript(() => {
    window.__lcp = 0;
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lcp = e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true });
  });
  await page.goto(BASE + route, { waitUntil: "load" });
  await page.waitForTimeout(400);
  return page.evaluate(() => {
    const n = performance.getEntriesByType("navigation")[0];
    const fcp = performance.getEntriesByName("first-contentful-paint")[0];
    return { ttfb: n.responseStart, fcp: fcp ? fcp.startTime : NaN, lcp: window.__lcp, load: n.loadEventEnd };
  });
}

// Soft navigation from /feed by clicking a link: time to first visible change and to final content.
async function softNav(page, href) {
  await page.goto(BASE + "/feed", { waitUntil: "load" });
  await page.waitForTimeout(1500); // let prefetch settle, like a real user reading
  const t = await page.evaluate((href) => new Promise((resolve) => {
    const main = document.querySelector("main");
    const before = main.innerHTML.length;
    const a = document.querySelector(`a[href="${href}"]`);
    const t0 = performance.now();
    let first = null;
    const mo = new MutationObserver(() => {
      if (first == null && (location.pathname + location.search === href || document.querySelector("main [data-skeleton]") || document.querySelector("[data-link-pending]"))) first = performance.now() - t0;
      if (location.pathname + location.search === href && !document.querySelector("main [data-skeleton]") && document.querySelector("main").innerHTML.length !== before) {
        // content ready
        requestAnimationFrame(() => { mo.disconnect(); resolve({ feedback: first, content: performance.now() - t0 }); });
      }
    });
    mo.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
    a.click();
    setTimeout(() => resolve({ feedback: first, content: NaN }), 15000);
  }), href);
  return t;
}

(async () => {
  const browser = await chromium.launch();
  const out = { label, hard: {}, soft: {} };
  for (const [dev, opts] of [["desktop", { viewport: { width: 1440, height: 900 } }], ["iphone14", devices["iPhone 14"]]]) {
    const ctx = await browser.newContext(opts);
    await login(ctx);
    out.hard[dev] = {};
    for (const r of ONLY_SOFT ? [] : ROUTES) {
      const rows = [];
      for (let i = 0; i < RUNS; i++) { const p = await ctx.newPage(); rows.push(await hardLoad(p, r)); await p.close(); }
      out.hard[dev][r] = Object.fromEntries(["ttfb", "fcp", "lcp"].map((k) => [k, Math.round(med(rows.map((x) => x[k])))]));
    }
    if (dev === "desktop") {
      for (const href of ["/gps", "/search", "/pings", "/locker"]) {
        const rows = [];
        for (let i = 0; i < RUNS; i++) { const p = await ctx.newPage(); rows.push(await softNav(p, href)); await p.close(); }
        out.soft[href] = { feedback: Math.round(med(rows.map((x) => x.feedback ?? NaN))), content: Math.round(med(rows.map((x) => x.content))) };
      }
    }
    await ctx.close();
  }
  await browser.close();
  console.log(JSON.stringify(out, null, 1));
  require("fs").writeFileSync(`./${label}.json`, JSON.stringify(out, null, 1));
})();
