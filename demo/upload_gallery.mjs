// Upload the sample models through the API and collect an analysis summary.
// Run against a stack that includes the upload endpoint:
//   API=http://localhost:8010 MODELS="$HOME/Desktop/3d models sim" node upload_gallery.mjs

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const API = process.env.API || "http://localhost:8010";
const MODELS = process.env.MODELS || path.join(os.homedir(), "Desktop", "3d models sim");

const CONFIG = [
  { folder: "mfr-3-inch-fpv-race-drone-frame-dji-vista-ready-model_files", type: "drone", mass: 250, name: "MFR 3-inch FPV race drone" },
  { folder: "dragonfly-fpv-drone-model_files", type: "drone", mass: 520, name: "Dragonfly FPV drone" },
  { folder: "f-22-raptor-detailed-model_files", type: "plane", mass: 1200, name: "F-22 Raptor" },
  { folder: "star-wars-x-wing-model_files", type: "plane", mass: 800, name: "Star Wars X-Wing" },
  { folder: "afterburner-variable-nozzle-model_files", type: "rocket", mass: 150, name: "Afterburner variable nozzle" },
];

function findStls(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...findStls(full));
    else if (/\.stl$/i.test(entry.name)) out.push(full);
  }
  return out;
}

const summaries = [];
for (const cfg of CONFIG) {
  const dir = path.join(MODELS, cfg.folder);
  if (!fs.existsSync(dir)) {
    console.log(`skip ${cfg.name}: folder missing`);
    continue;
  }
  const stls = findStls(dir);
  const form = new FormData();
  form.append("name", cfg.name);
  form.append("vehicle_type", cfg.type);
  form.append("mass_g", String(cfg.mass));
  for (const f of stls) {
    form.append("files", new Blob([fs.readFileSync(f)]), path.basename(f));
  }
  const up = await fetch(`${API}/api/designs/upload`, { method: "POST", body: form });
  if (!up.ok) {
    console.log(`FAIL ${cfg.name}: HTTP ${up.status} ${(await up.text()).slice(0, 160)}`);
    continue;
  }
  const design = await up.json();
  const an = await fetch(`${API}/api/designs/${design.id}/analysis`).then((r) => r.json());
  const wb = an.weight_balance;
  const aero = an.aerodynamics;
  summaries.push({
    id: design.id,
    name: cfg.name,
    type: cfg.type,
    mass_g: wb.total_mass_g,
    stability: `${wb.stability.metric}=${wb.stability.value} (${wb.stability.label})`,
    aero_summary: aero.summary,
    wind: an.wind ? `${an.wind.recommended_max_wind_ms} m/s recommended` : null,
    mesh: design.params.mesh,
  });
  console.log(`OK  ${cfg.name}: id=${design.id} parts=${stls.length} faces=${design.params.mesh.faces} mass=${wb.total_mass_g}g ${wb.stability.metric}=${wb.stability.value}`);
}

fs.writeFileSync(path.join(import.meta.dirname, "gallery.json"), JSON.stringify(summaries, null, 2));
console.log(`\nwrote gallery.json with ${summaries.length} models`);
