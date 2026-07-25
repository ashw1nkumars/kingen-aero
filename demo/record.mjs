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

// Orbit the model by dispatching pointer events on the canvas (drei
// OrbitControls listens to these), producing smooth rotation in the capture.
async function orbit(page, seconds = 2.4) {
  const steps = Math.round((SHORT ? 1.0 : seconds) * 30);
  await page.evaluate(async (n) => {
    const el = document.querySelector("canvas");
    if (!el) return;
    const r = el.getBoundingClientRect();
    const cx = r.x + r.width / 2;
    const cy = r.y + r.height / 2;
    const ev = (t, x, y) =>
      el.dispatchEvent(
        new PointerEvent(t, { clientX: x, clientY: y, bubbles: true, pointerId: 1, button: 0, buttons: 1 }),
      );
    ev("pointerdown", cx, cy);
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const dx = Math.sin(t * Math.PI * 1.4) * r.width * 0.24;
      const dy = Math.sin(t * Math.PI) * r.height * 0.06;
      ev("pointermove", cx + dx, cy - dy);
      await new Promise((res) => setTimeout(res, 16));
    }
    ev("pointerup", cx, cy);
  }, steps);
}

async function openDesign(page, name) {
  try {
    await page.getByRole("button", { name: new RegExp(name, "i") }).first().click({ timeout: 3000 });
    return true;
  } catch {
    return false;
  }
}

async function setWind(page, fraction) {
  await page.evaluate((frac) => {
    const ranges = [...document.querySelectorAll('input[type="range"]')];
    const windRange = ranges.find((r) => {
      let n = r;
      for (let i = 0; i < 8 && n; i++, n = n.parentElement) {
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

  // Landing, then into the editor.
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" }).catch(() => {});
  await sleep(page, 2800);
  try {
    await page.getByRole("link", { name: /launch the editor/i }).first().click({ timeout: 1500 });
  } catch {
    await page.goto(`${BASE}/editor`, { waitUntil: "networkidle" }).catch(() => {});
  }
  await sleep(page, 1400);

  // Uploaded real models render as their actual mesh (skipped gracefully if a
  // fresh database has none of them).
  for (const model of ["F-22 Raptor", "Star Wars X-Wing"]) {
    if (await openDesign(page, model)) {
      await sleep(page, 1600);
      await orbit(page, 2.6);
    }
    if (SHORT) break;
  }

  // A fresh parametric drone, tuned live.
  await clickButton(page, /^drone$/i);
  await sleep(page, 1400);
  await orbit(page, 2.2);

  // Open every analysis module, then sweep the wind so the animated flow field
  // and the model response ramp up.
  await clickButton(page, /expand all/i, 1500);
  await sleep(page, 1200);
  await setWind(page, 0.92);
  await sleep(page, 1700);
  await setWind(page, 0.45);
  await sleep(page, 800);

  if (!SHORT) {
    // LLM design advisor (live).
    await clickButton(page, /get advice|refresh advice/i);
    await page
      .waitForFunction(
        () =>
          [...document.querySelectorAll("section,div,p")].some(
            (n) => /via (openai|anthropic|mock|ollama|openrouter)/i.test(n.textContent || ""),
          ),
        { timeout: 12000 },
      )
      .catch(() => {});
    await sleep(page, 2600);

    // Export a print-ready file.
    await clickButton(page, /export stl/i);
    await sleep(page, 1200);
  }

  await ctx.close();
  await browser.close();
}

run().then(
  () => console.log("recording done"),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
