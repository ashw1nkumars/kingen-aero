// Playwright-driven, deterministic walkthrough for the showcase demo.
// Records the viewport to a webm; encode.sh normalizes it to a smooth mp4/gif.
//
//   DEMO_URL=http://localhost:5174 OUT_DIR=./raw SHORT=1 node record.mjs
//
// SHORT=1 records a quick clip to validate the pipeline before the full run.

import { chromium } from "playwright";

const BASE = process.env.DEMO_URL || "http://localhost:5174";
const OUT = process.env.OUT_DIR || "./raw";
const SHORT = process.env.SHORT === "1";
const W = 1280;
const H = 800;

const sleep = (page, ms) => page.waitForTimeout(SHORT ? Math.min(ms, 600) : ms);

async function clickButton(page, name, timeout = 4000) {
  try {
    await page.getByRole("button", { name, exact: false }).first().click({ timeout });
    return true;
  } catch {
    return false;
  }
}

async function orbit(page, seconds = 2.2) {
  const canvas = page.locator("canvas").first();
  const box = await canvas.boundingBox();
  if (!box) return;
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const steps = Math.round((SHORT ? 1.0 : seconds) * 30);
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const dx = Math.sin(t * Math.PI * 1.5) * box.width * 0.22;
    const dy = Math.sin(t * Math.PI) * box.height * 0.08;
    await page.mouse.move(cx + dx, cy - dy);
    await page.waitForTimeout(16);
  }
  await page.mouse.up();
}

async function scrollAnalysis(page, fraction) {
  await page.evaluate((f) => {
    const el = [...document.querySelectorAll("*")].find(
      (e) => e.scrollHeight > e.clientHeight + 50 && e.clientHeight > 300 && e.getBoundingClientRect().left > 700,
    );
    if (el) el.scrollTop = Math.round(el.scrollHeight * f);
  }, fraction);
}

async function setWind(page, fraction) {
  // Find the range input inside the section mentioning "Wind" and set it (React-safe).
  await page.evaluate((frac) => {
    const ranges = [...document.querySelectorAll('input[type="range"]')];
    const windRange = ranges.find((r) => {
      let n = r;
      for (let i = 0; i < 6 && n; i++, n = n.parentElement) {
        if (/wind/i.test(n.textContent || "")) return true;
      }
      return false;
    });
    if (!windRange) return;
    const max = parseFloat(windRange.max || "100");
    const min = parseFloat(windRange.min || "0");
    const val = min + (max - min) * frac;
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
    setter.call(windRange, String(val));
    windRange.dispatchEvent(new Event("input", { bubbles: true }));
    windRange.dispatchEvent(new Event("change", { bubbles: true }));
  }, fraction);
}

async function run() {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({
    viewport: { width: W, height: H },
    deviceScaleFactor: 1,
    acceptDownloads: true,
    recordVideo: { dir: OUT, size: { width: W, height: H } },
  });
  const page = await ctx.newPage();
  page.on("download", (d) => d.saveAs(`${OUT}/export-${Date.now()}.stl`).catch(() => {}));

  // Landing (if present) then editor.
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" }).catch(() => {});
  await sleep(page, 2800);
  // The landing CTA is a router link (anchor), not a button.
  let launched = false;
  try {
    await page.getByRole("link", { name: /launch the editor/i }).first().click({ timeout: 1500 });
    launched = true;
  } catch {
    launched = false;
  }
  if (!launched) {
    await page.goto(`${BASE}/editor`, { waitUntil: "networkidle" }).catch(() => {});
  }
  await sleep(page, 1400);

  for (const vt of ["Drone", "Plane", "Rocket"]) {
    await clickButton(page, new RegExp(`^${vt}$`, "i"));
    await sleep(page, 1400);
    await orbit(page, 2.4);
    if (SHORT) break;
  }

  // Analysis + wind sweep on the last vehicle.
  await scrollAnalysis(page, 0.28);
  await sleep(page, 1200);
  await setWind(page, 0.9);
  await sleep(page, 1600);
  await setWind(page, 0.4);
  await sleep(page, 800);

  if (!SHORT) {
    // Design advisor (live LLM).
    await scrollAnalysis(page, 0.0);
    await clickButton(page, /get advice|refresh advice/i);
    await page
      .waitForFunction(
        () => {
          const c = [...document.querySelectorAll("section,div")].find(
            (n) => /design advisor/i.test(n.textContent || "") && (n.textContent || "").length > 260,
          );
          return !!c;
        },
        { timeout: 12000 },
      )
      .catch(() => {});
    await sleep(page, 2600);

    // Export a print-ready file.
    await scrollAnalysis(page, 1.0);
    await sleep(page, 600);
    await clickButton(page, /export stl/i);
    await sleep(page, 1200);
  }

  await ctx.close(); // flushes the video file
  await browser.close();
}

run().then(
  () => console.log("recording done"),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
