// Design checks that do not need eyes. Usage:
//   PW_DIR=<playwright-core folder> BASE_URL=http://localhost:5173 node e2e/verify.mjs
// Static checks (tokens, raw hex, orange, contrast) plus browser checks (no
// horizontal scroll, 44 px touch targets, gauge values) against stubbed APIs.

import { createRequire } from "node:module";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

import { installStubs } from "./stub.mjs";

const require = createRequire(path.join(process.env.PW_DIR ?? process.cwd(), "x.js"));
const { chromium } = require("playwright-core");
const BASE = process.env.BASE_URL ?? "http://localhost:5173";
let failed = 0;
const check = (name, ok, extra = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? "  " + extra : ""}`);
  if (!ok) failed++;
};

// ── static ──────────────────────────────────────────────────────────────────
const tokens = readFileSync("src/styles/tokens.css", "utf8");
const tok = (n) => tokens.match(new RegExp(`--${n}:\\s*(#[0-9a-fA-F]{6})`))?.[1];
const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
for (const n of ["text", "muted", "accent", "marginal", "unstable"]) {
  for (const bg of ["bg", "surface"]) {
    const r = ratio(tok(n), tok(bg));
    check(`contrast ${n} on ${bg} >= 4.5`, r >= 4.5, r.toFixed(2));
  }
}
check("contrast on-accent on accent >= 4.5", ratio(tok("on-accent"), tok("accent")) >= 4.5);

const files = [];
(function walk(d) {
  for (const f of readdirSync(d)) {
    const p = path.join(d, f);
    statSync(p).isDirectory() ? walk(p) : files.push(p);
  }
})("src");
const hexes = [];
for (const f of files) {
  if (f.endsWith("tokens.css")) continue;
  const s = readFileSync(f, "utf8");
  for (const m of s.matchAll(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g)) hexes.push(`${f}:${m[0]}`);
  for (const m of s.matchAll(/rgba?\(\s*\d+/g)) hexes.push(`${f}:${m[0]}`);
}
check("no raw hex / rgb outside tokens.css", hexes.length === 0, hexes.slice(0, 5).join(" "));

const orange = [];
for (const m of tokens.matchAll(/#([0-9a-fA-F]{6})/g)) {
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const d = max - min;
  if (d === 0) continue;
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  const sat = d / (1 - Math.abs(max + min - 1) || 1);
  if (h >= 12 && h <= 40 && sat > 0.45) orange.push(m[0]);
}
check("no orange value in tokens", orange.length === 0, orange.join(" "));

// ── browser ─────────────────────────────────────────────────────────────────
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
for (const [w, h] of [[360, 740], [390, 844], [1440, 900], [1920, 1080]]) {
  for (const url of ["/", "/editor"]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 600 });
    const page = await ctx.newPage();
    await installStubs(page);
    await page.goto(BASE + url, { waitUntil: "load" });
    await page.waitForTimeout(url === "/" ? 1500 : 12000);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(`no horizontal scroll ${w}px ${url}`, over <= 0, `overflow ${over}`);
    if (w <= 390) {
      const small = await page.evaluate(() => {
        const bad = [];
        for (const el of document.querySelectorAll("button, a[href], input:not(.visually-hidden), select, [role=tab]")) {
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          if (r.width === 0 || r.height === 0 || cs.visibility === "hidden" || el.closest("[hidden]")) continue;
          if (el.tagName === "A" && el.className === "" && el.textContent?.trim() === "") continue;
          if (r.height < 43.5) bad.push(`${el.tagName}.${el.className}:${Math.round(r.height)}`);
        }
        return bad;
      });
      check(`touch targets >= 44px ${w}px ${url}`, small.length === 0, small.slice(0, 4).join(" "));
    }
    if (url === "/editor" && w === 1440) {
      const vals = await page.$$eval(".ibar .readout", (els) => els.map((e) => e.getAttribute("data-value")));
      check("instrument bar shows mass, cg, margin, wind", vals.join("|") === "1184|312|9.8|22", vals.join("|"));
      const chip = await page.textContent(".status-chip");
      check("status chip carries the word", /STABLE/.test(chip ?? ""), chip ?? "");
    }
    await ctx.close();
  }
}
await browser.close();
console.log(failed ? `${failed} check(s) failed` : "all checks passed");
process.exit(failed ? 1 : 0);
