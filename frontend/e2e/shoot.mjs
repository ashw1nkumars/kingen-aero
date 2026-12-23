// Screenshot runner. Usage:
//   PW_DIR=<folder with playwright-core installed> node e2e/shoot.mjs <outDir> [scenario ...]
// Needs the Vite dev server on http://localhost:5173 (npm run dev). The API is
// fully stubbed (see stub.mjs), so no backend, Docker or database is needed.

import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import path from "node:path";

import { installStubs } from "./stub.mjs";

const require = createRequire(path.join(process.env.PW_DIR ?? process.cwd(), "x.js"));
const { chromium } = require("playwright-core");

const BASE = process.env.BASE_URL ?? "http://localhost:5173";
const out = process.argv[2];
const only = process.argv.slice(3);
if (!out) throw new Error("usage: shoot.mjs <outDir> [scenario ...]");
mkdirSync(out, { recursive: true });

const DESKTOP = { width: 1440, height: 900 };
const MOBILE = { width: 390, height: 844 };

const settle = (page, ms = 3500) => page.waitForTimeout(ms);

async function open(browser, viewport, url, opts = {}) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, hasTouch: viewport.width < 600 });
  const page = await ctx.newPage();
  page.on("console", (m) => {
    if (m.type() === "error") console.log("console.error:", m.text().slice(0, 200));
  });
  page.on("pageerror", (e) => console.log("pageerror:", e.message));
  await installStubs(page, opts);
  await page.goto(BASE + url, { waitUntil: "load" });
  return { ctx, page };
}

async function openDesign(page, name) {
  await page.getByRole("button", { name: new RegExp(name) }).first().click();
}

async function editorShot(b, vp, tag, name, opts = {}, steps = async () => {}, wait = 14000) {
  const { ctx, page } = await open(b, vp, "/editor", opts);
  await page.addInitScript(() => {});
  await settle(page, wait);
  await steps(page, vp);
  await page.screenshot({ timeout: 120000, path: `${out}/${name}-${tag}.png` });
  await ctx.close();
}
const openMods = (ids) => (page) => page.evaluate((ids) => ids.forEach((i) => localStorage.setItem("kingen.module." + i, "1")), ids);

const scenarios = {
  "mobile-analysis": async (b, vp, tag) => {
    if (tag !== "mobile") return;
    await editorShot(b, vp, tag, "editor-analysis", {}, async (page) => {
      await page.getByRole("tab", { name: "analysis" }).click();
      await page.waitForTimeout(500);
    });
  },
  "state-empty": (b, vp, tag) => editorShot(b, vp, tag, "state-empty", { empty: true }, async () => {}, 4000),
  "state-down": (b, vp, tag) => editorShot(b, vp, tag, "state-down", { down: true }, async () => {}, 4000),
  "state-analyzing": (b, vp, tag) => editorShot(b, vp, tag, "state-analyzing", { analysisDelayMs: 600000 }, async () => {}, 5000),
  "state-advisor": (b, vp, tag) =>
    editorShot(b, vp, tag, "state-advisor", { adviceDelayMs: 600000 }, async (page) => {
      if (vp.width < 900) await page.getByRole("tab", { name: "analysis" }).click();
      await page.getByRole("button", { name: /ADVISOR/i }).first().click();
      await page.getByRole("button", { name: "Get advice" }).click();
      await page.waitForTimeout(800);
    }),
  "state-advice": (b, vp, tag) =>
    editorShot(b, vp, tag, "state-advice", {}, async (page) => {
      if (vp.width < 900) await page.getByRole("tab", { name: "analysis" }).click();
      await page.getByRole("button", { name: /ADVISOR/i }).first().click();
      await page.getByRole("button", { name: "Get advice" }).click();
      await page.waitForTimeout(1200);
    }),
  "state-upload": (b, vp, tag) =>
    editorShot(b, vp, tag, "state-upload", { uploadFail: true }, async (page) => {
      await page.getByRole("button", { name: /UPLOAD MODEL/i }).click();
      await page.setInputFiles('input[type=file]', { name: "race-frame-5in.stl", mimeType: "model/stl", buffer: Buffer.from("solid x\nendsolid x\n") });
      await page.getByRole("button", { name: "Upload and simulate" }).click();
      await page.waitForTimeout(1200);
    }),
  "state-progress": (b, vp, tag) =>
    editorShot(b, vp, tag, "state-progress", {}, async (page) => {
      await page.getByRole("button", { name: /UPLOAD MODEL/i }).click();
      await page.setInputFiles('input[type=file]', { name: "race-frame-5in.stl", mimeType: "model/stl", buffer: Buffer.from("solid x\nendsolid x\n") });
      await page.evaluate(() => window.__kingen.setState({ uploading: true, uploadProgress: 0.46 }));
      await page.waitForTimeout(500);
    }),
  "modules-open": (b, vp, tag) =>
    editorShot(b, vp, tag, "modules-open", {}, async (page) => {
      if (vp.width < 900) await page.getByRole("tab", { name: "analysis" }).click();
      await page.getByRole("button", { name: "Expand" }).click();
      await page.waitForTimeout(600);
    }),
  "editor-plane": async (b, vp, tag) => {
    const { ctx, page } = await open(b, vp, "/editor");
    await settle(page, 16000);
    await page.screenshot({ timeout: 120000, path: `${out}/editor-plane-${tag}.png` });
    await ctx.close();
  },
  "editor-rocket": async (b, vp, tag) => {
    const { ctx, page } = await open(b, vp, "/editor");
    await settle(page, 2500);
    await openDesign(page, "Sounder");
    await settle(page, 12000);
    await page.screenshot({ timeout: 120000, path: `${out}/editor-rocket-${tag}.png` });
    await ctx.close();
  },
  "editor-upload": async (b, vp, tag) => {
    const { ctx, page } = await open(b, vp, "/editor");
    await settle(page, 2500);
    await openDesign(page, "FPV race");
    await settle(page, 14000);
    await page.screenshot({ timeout: 120000, path: `${out}/editor-upload-${tag}.png` });
    await ctx.close();
  },
  landing: async (b, vp, tag) => {
    const { ctx, page } = await open(b, vp, "/");
    await settle(page, 2500);
    await page.screenshot({ timeout: 120000, path: `${out}/landing-${tag}.png` });
    // scroll through to trigger reveals, then take a full page shot
    const h = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < h; y += 350) {
      await page.evaluate((yy) => window.scrollTo(0, yy), y);
      await page.waitForTimeout(700);
    }
    await page.waitForTimeout(800);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(300);
    await page.screenshot({ timeout: 120000, path: `${out}/landing-full-${tag}.png`, fullPage: true });
    await ctx.close();
  },
};

const tags = [
  ["desktop", DESKTOP],
  ["mobile", MOBILE],
];

const browser = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const run = only.length ? only : Object.keys(scenarios);
for (const name of run) {
  const fn = scenarios[name];
  if (!fn) {
    console.log("unknown scenario", name);
    continue;
  }
  for (const [tag, vp] of tags) {
    console.log("shoot", name, tag);
    await fn(browser, vp, tag);
  }
}
await browser.close();
