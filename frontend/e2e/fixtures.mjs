// Fixture data for the Playwright screenshot run. Shapes follow
// backend/schemas/*.py; nothing here needs the backend, Docker or a database.

const NOW = "2026-12-20T10:00:00Z";

// ── GLB generator ───────────────────────────────────────────────────────────
// A small X-frame quad body (centre plate plus four angled arms), in mm,
// centred at the origin in the design frame (x forward, y right, z up).
function box(cx, cy, cz, sx, sy, sz, yaw = 0) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const hx = sx / 2;
  const hy = sy / 2;
  const hz = sz / 2;
  const faces = [
    { n: [1, 0, 0], v: [[hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz], [hx, -hy, hz]] },
    { n: [-1, 0, 0], v: [[-hx, hy, -hz], [-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz]] },
    { n: [0, 1, 0], v: [[hx, hy, -hz], [-hx, hy, -hz], [-hx, hy, hz], [hx, hy, hz]] },
    { n: [0, -1, 0], v: [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz]] },
    { n: [0, 0, 1], v: [[-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]] },
    { n: [0, 0, -1], v: [[-hx, hy, -hz], [hx, hy, -hz], [hx, -hy, -hz], [-hx, -hy, -hz]] },
  ];
  const rot = (p) => [p[0] * c - p[1] * s + cx, p[0] * s + p[1] * c + cy, p[2] + cz];
  const rotN = (n) => [n[0] * c - n[1] * s, n[0] * s + n[1] * c, n[2]];
  const pos = [];
  const nor = [];
  const idx = [];
  faces.forEach((f, i) => {
    f.v.forEach((p) => {
      pos.push(...rot(p));
      nor.push(...rotN(f.n));
    });
    const b = i * 4;
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  });
  return { pos, nor, idx };
}

export function buildGlb() {
  const parts = [
    box(0, 0, 0, 90, 60, 24),
    box(0, 0, 14, 60, 36, 6),
    box(62, 62, 0, 120, 14, 8, Math.PI / 4),
    box(62, -62, 0, 120, 14, 8, -Math.PI / 4),
    box(-62, 62, 0, 120, 14, 8, -Math.PI / 4),
    box(-62, -62, 0, 120, 14, 8, Math.PI / 4),
    box(105, 105, 8, 30, 30, 18),
    box(105, -105, 8, 30, 30, 18),
    box(-105, 105, 8, 30, 30, 18),
    box(-105, -105, 8, 30, 30, 18),
  ];
  const pos = [];
  const nor = [];
  const idx = [];
  let base = 0;
  for (const p of parts) {
    pos.push(...p.pos);
    nor.push(...p.nor);
    idx.push(...p.idx.map((i) => i + base));
    base += p.pos.length / 3;
  }
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], pos[i + k]);
      max[k] = Math.max(max[k], pos[i + k]);
    }
  }
  const posBuf = Buffer.from(new Float32Array(pos).buffer);
  const norBuf = Buffer.from(new Float32Array(nor).buffer);
  const idxBuf = Buffer.from(new Uint16Array(idx).buffer);
  const pad = (b) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4)]);
  const bin = Buffer.concat([pad(posBuf), pad(norBuf), pad(idxBuf)]);
  const json = {
    asset: { version: "2.0", generator: "kingen-aero e2e fixture" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, indices: 2 }] }],
    buffers: [{ byteLength: bin.length }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: posBuf.length, target: 34962 },
      { buffer: 0, byteOffset: pad(posBuf).length, byteLength: norBuf.length, target: 34962 },
      {
        buffer: 0,
        byteOffset: pad(posBuf).length + pad(norBuf).length,
        byteLength: idxBuf.length,
        target: 34963,
      },
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count: pos.length / 3, type: "VEC3", min, max },
      { bufferView: 1, componentType: 5126, count: nor.length / 3, type: "VEC3" },
      { bufferView: 2, componentType: 5123, count: idx.length, type: "SCALAR" },
    ],
  };
  // JSON chunk is padded with spaces, not zeros.
  let jsonRaw = Buffer.from(JSON.stringify(json));
  while (jsonRaw.length % 4) jsonRaw = Buffer.concat([jsonRaw, Buffer.from(" ")]);
  const header = Buffer.alloc(12);
  header.write("glTF", 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(12 + 8 + jsonRaw.length + 8 + bin.length, 8);
  const jh = Buffer.alloc(8);
  jh.writeUInt32LE(jsonRaw.length, 0);
  jh.write("JSON", 4);
  const bh = Buffer.alloc(8);
  bh.writeUInt32LE(bin.length, 0);
  bh.write("BIN\0", 4);
  return { glb: Buffer.concat([header, jh, jsonRaw, bh, bin]), bbox: [...min, ...max] };
}

// ── Designs ─────────────────────────────────────────────────────────────────
const plane = {
  id: 1,
  name: "Trainer 1200",
  vehicle_type: "plane",
  params: {
    source: "parametric",
    mesh: null,
    geometry: {
      kind: "plane",
      wingspan_mm: 1200,
      wing_chord_mm: 200,
      wing_le_from_nose_mm: 300,
      fuselage_length_mm: 950,
      fuselage_diameter_mm: 70,
      tail_span_mm: 360,
      tail_chord_mm: 120,
      tail_le_from_nose_mm: 780,
    },
    components: [
      { id: "motor", label: "Motor and prop", mass_g: 92, position_mm: [20, 0, 0] },
      { id: "battery", label: "Battery 4S 1500", mass_g: 180, position_mm: [210, 0, -6] },
      { id: "esc", label: "ESC", mass_g: 38, position_mm: [150, 0, 0] },
      { id: "servos", label: "Servos x4", mass_g: 36, position_mm: [520, 0, 0] },
      { id: "rx", label: "Receiver", mass_g: 12, position_mm: [330, 0, 8] },
      { id: "airframe", label: "Printed airframe", mass_g: 826, position_mm: [450, 0, 0] },
    ],
  },
  notes: "",
  created_at: NOW,
  updated_at: NOW,
};

const rocket = {
  id: 2,
  name: "Sounder 66",
  vehicle_type: "rocket",
  params: {
    source: "parametric",
    mesh: null,
    geometry: {
      kind: "rocket",
      body_diameter_mm: 66,
      body_length_mm: 600,
      nose_length_mm: 130,
      num_fins: 4,
      fin_root_mm: 120,
      fin_tip_mm: 60,
      fin_span_mm: 70,
      fin_sweep_mm: 60,
    },
    components: [
      { id: "nose", label: "Nose cone", mass_g: 48, position_mm: [65, 0, 0] },
      { id: "recovery", label: "Recovery bay", mass_g: 96, position_mm: [260, 0, 0] },
      { id: "motor", label: "Motor mount", mass_g: 160, position_mm: [610, 0, 0] },
      { id: "fins", label: "Fin set", mass_g: 54, position_mm: [690, 0, 0] },
    ],
  },
  notes: "",
  created_at: NOW,
  updated_at: NOW,
};

export function makeUploadDesign(id, name, bbox) {
  return {
    id,
    name,
    vehicle_type: "drone",
    params: {
      source: "upload",
      geometry: {
        kind: "drone",
        arm_length_mm: 150,
        num_rotors: 4,
        body_width_mm: 90,
        body_length_mm: 60,
        body_height_mm: 24,
        prop_diameter_in: 5,
      },
      components: [
        { id: "mesh", label: "Printed frame", mass_g: 96, position_mm: [0, 0, 0] },
        { id: "battery", label: "Battery 6S 1300", mass_g: 190, position_mm: [-6, 0, 18] },
        { id: "motors", label: "Motors x4", mass_g: 124, position_mm: [0, 0, 8] },
      ],
      mesh: {
        filename: "race-frame-5in.stl",
        faces: 48212,
        bbox_mm: bbox,
        surface_area_cm2: 412.6,
        volume_cm3: 38.4,
        watertight: true,
      },
    },
    notes: "",
    created_at: NOW,
    updated_at: NOW,
  };
}

export function makeDesigns(uploadBbox) {
  return [plane, rocket, makeUploadDesign(3, "FPV race frame 5in", uploadBbox)];
}

export const spec = {
  motor: { kv: 1800, max_thrust_g: 1400, mass_g: 92, count: 1 },
  battery: { mass_g: 180, capacity_mah: 1500, cells: 4, voltage_v: 14.8 },
  payload_g: 0,
  use_case: "general",
  air_density_kg_m3: 1.225,
};

export const providers = {
  active: "mock",
  resolved: "mock",
  available: { mock: true, openai: true, anthropic: true, openrouter: false, ollama: true },
  models: {
    mock: "deterministic offline",
    openai: "gpt-4o-mini",
    anthropic: "claude-sonnet-4-5",
    openrouter: "meta-llama/llama-3.3-70b",
    ollama: "llama3.1:8b",
  },
};

export const advice = {
  provider: "anthropic",
  feedback:
    "Balance looks healthy: the CG sits 9.8 percent of chord ahead of the neutral point, inside the 5 to 15 percent window, so the trainer should be forgiving on launch. Wing loading is 49 g/dm2, which is gentle enough for a hand toss in light wind. The weakest point is the 826 g airframe: dropping infill on the rear fuselage would move the CG forward and save roughly 60 g.",
  explanation:
    "Static margin is the distance between the CG and the neutral point, as a share of mean chord. More margin means more pitch stability but a heavier tail load; 5 to 15 percent is the usual trainer range.",
};

export const materials = [
  { id: 1, name: "PLA", density_g_cm3: 1.24, tensile_mpa: 50, hdt_c: 55, cost_per_kg: 22, printability: "easy", notes: "Stiff and easy to print; softens in a hot car." },
  { id: 2, name: "PETG", density_g_cm3: 1.27, tensile_mpa: 45, hdt_c: 70, cost_per_kg: 26, printability: "easy", notes: "Tougher than PLA with a little flex." },
  { id: 3, name: "ASA", density_g_cm3: 1.07, tensile_mpa: 40, hdt_c: 95, cost_per_kg: 32, printability: "moderate", notes: "UV stable, good outdoors." },
  { id: 4, name: "LW-PLA", density_g_cm3: 0.8, tensile_mpa: 30, hdt_c: 55, cost_per_kg: 38, printability: "moderate", notes: "Foaming filament for light wings." },
];

// ── Analysis ────────────────────────────────────────────────────────────────
const KMH = 3.6;
const lim = (label, ms, hint) => ({ label, value_ms: ms, value_kmh: Math.round(ms * KMH), hint });

function planeAnalysis(p) {
  const g = p.geometry;
  const mass = Math.round(1184 + (g.wingspan_mm - 1200) * 0.25);
  const margin = 9.8 + (g.wing_le_from_nose_mm - 300) * -0.012;
  const ok = margin >= 5 && margin <= 15;
  const label = ok ? "stable" : margin > 3 && margin < 5 ? "marginal" : margin > 15 ? "marginal" : "unstable";
  const total = p.components.reduce((a, c) => a + c.mass_g, 0);
  return {
    weight_balance: {
      total_mass_g: mass,
      cg_mm: [312, 0, 3],
      components: p.components.map((c) => ({ id: c.id, label: c.label, mass_g: c.mass_g, fraction: c.mass_g / total })),
      stability: {
        metric: "static_margin_pct",
        value: Number(margin.toFixed(1)),
        label,
        ok,
        target: "5 to 15 %",
        reference_mm: 358,
        notes: ["CG is 46 mm ahead of the neutral point.", "Margin is inside the trainer window."],
      },
    },
    aerodynamics: {
      vehicle_type: "plane",
      summary: "Gentle trainer: low wing loading, benign stall.",
      metrics: [
        { key: "wing_area", label: "Wing area", value: 24.0, unit: "dm2", good: null, hint: "Span times chord." },
        { key: "aspect_ratio", label: "Aspect ratio", value: 6.0, unit: "", good: true, hint: "Span over chord." },
        { key: "wing_loading", label: "Wing loading", value: mass / 24.0, unit: "g/dm2", good: true, hint: "Lower is gentler." },
        { key: "stall", label: "Stall speed", value: 8.6, unit: "m/s", good: true, hint: "Level flight, clean." },
        { key: "cruise", label: "Cruise speed", value: 15.2, unit: "m/s", good: null, hint: "Best glide." },
        { key: "ld", label: "Glide ratio", value: 11.4, unit: "", good: true, hint: "Estimated L/D." },
        { key: "tw", label: "Thrust to weight", value: 1.18, unit: "", good: true, hint: "Static." },
      ],
      warnings: [],
    },
    wind: {
      vehicle_type: "plane",
      recommended_max_wind_ms: 6.1,
      marginal_max_wind_ms: 10.7,
      summary: "Comfortable up to a fresh breeze; hard to penetrate past 38 km/h.",
      limits: [
        lim("Comfortable headwind", 6.1, "Easy to penetrate and make progress upwind."),
        lim("Max penetrable wind", 10.7, "Near the airspeed where you can no longer push upwind."),
        lim("Crosswind on landing", 3.0, "Sideways component the airframe can absorb on touchdown."),
        lim("Gust tolerance", 4.1, "Higher wing loading rides gusts better."),
      ],
      conditions: [
        { situation: "Calm to light breeze", verdict: "ok" },
        { situation: "Steady wind up to 38 km/h", verdict: "caution" },
        { situation: "Strong / gusty beyond that", verdict: "risk" },
      ],
      notes: ["Estimates are analytical; test in calm air first."],
    },
    weaknesses: [],
    materials: [
      { name: "LW-PLA", score: 91, rationale: "Light wings keep wing loading low." },
      { name: "PLA", score: 78, rationale: "Stiff and cheap; fine for the fuselage." },
      { name: "PETG", score: 70, rationale: "Tougher on hard landings, a little heavier." },
      { name: "ASA", score: 54, rationale: "Weather proof but warps on large flat parts." },
    ],
    recommended_material: materials[3],
    print_settings: {
      material: "LW-PLA",
      part_class: "wing",
      layer_height_mm: 0.2,
      infill_pct: 12,
      walls: 2,
      orientation_hint: "Print wings flat, leading edge up.",
      supports: false,
      nozzle_c: 230,
      bed_c: 60,
      rationale: "Thin walls and low infill keep the airframe light without losing stiffness.",
    },
    cost: {
      material: "LW-PLA",
      printed_mass_g: 826,
      filament_cost: 31.4,
      currency: "USD",
      print_time_h: 19.5,
      note: "Estimate from printed mass; excludes failed prints.",
    },
  };
}

function rocketAnalysis(p) {
  const total = p.components.reduce((a, c) => a + c.mass_g, 0);
  return {
    weight_balance: {
      total_mass_g: 358,
      cg_mm: [468, 0, 0],
      components: p.components.map((c) => ({ id: c.id, label: c.label, mass_g: c.mass_g, fraction: c.mass_g / total })),
      stability: {
        metric: "stability_caliber",
        value: 0.9,
        label: "marginal",
        ok: false,
        target: "1 to 2 cal",
        reference_mm: 504,
        notes: ["CP is only 36 mm behind the CG.", "Add nose weight or enlarge the fins."],
      },
    },
    aerodynamics: {
      vehicle_type: "rocket",
      summary: "Slender body; stability is the limiting factor.",
      metrics: [
        { key: "cd", label: "Drag coefficient", value: 0.52, unit: "", good: null, hint: "Subsonic estimate." },
        { key: "apogee", label: "Apogee", value: 312, unit: "m", good: null, hint: "Ideal, no wind." },
        { key: "tw", label: "Thrust to weight", value: 6.4, unit: "", good: true, hint: "At liftoff." },
        { key: "rail", label: "Rail exit speed", value: 14.8, unit: "m/s", good: false, hint: "Aim for 15 or more." },
      ],
      warnings: ["Rail exit speed is below the 15 m/s guideline."],
    },
    wind: {
      vehicle_type: "rocket",
      recommended_max_wind_ms: 3.4,
      marginal_max_wind_ms: 6.8,
      summary: "Launch only in light wind; low stability weathercocks hard.",
      limits: [lim("Safe launch wind", 3.4, "Thrust off the rail versus weathercocking."), lim("Marginal launch wind", 6.8, "Expect a strong arc into the wind.")],
      conditions: [
        { situation: "Calm to light breeze", verdict: "ok" },
        { situation: "Steady wind up to 24 km/h", verdict: "caution" },
        { situation: "Anything stronger", verdict: "risk" },
      ],
      notes: [],
    },
    weaknesses: ["Stability is under one caliber; add 30 g of nose weight.", "Fin root is thin for the printed layer height."],
    materials: [
      { name: "PETG", score: 82, rationale: "Survives landings." },
      { name: "ASA", score: 74, rationale: "Handles a hot motor casing." },
      { name: "PLA", score: 60, rationale: "Softens near the motor mount." },
    ],
    recommended_material: materials[1],
    print_settings: {
      material: "PETG",
      part_class: "body",
      layer_height_mm: 0.16,
      infill_pct: 25,
      walls: 3,
      orientation_hint: "Print the body upright with fins separate.",
      supports: false,
      nozzle_c: 240,
      bed_c: 75,
      rationale: "Extra walls resist ground impact.",
    },
    cost: { material: "PETG", printed_mass_g: 358, filament_cost: 9.3, currency: "USD", print_time_h: 8.2, note: "Estimate from printed mass." },
  };
}

function droneAnalysis(p) {
  const total = p.components.reduce((a, c) => a + c.mass_g, 0);
  return {
    weight_balance: {
      total_mass_g: 410,
      cg_mm: [-6, 0, 11],
      components: p.components.map((c) => ({ id: c.id, label: c.label, mass_g: c.mass_g, fraction: c.mass_g / total })),
      stability: {
        metric: "cg_offset_mm",
        value: 4.2,
        label: "stable",
        ok: true,
        target: "0 to 10 mm",
        reference_mm: 0,
        notes: ["CG is within 5 mm of the rotor centroid."],
      },
    },
    aerodynamics: {
      vehicle_type: "drone",
      summary: "Estimated from the mesh bounding box.",
      metrics: [
        { key: "tw", label: "Thrust to weight", value: 5.1, unit: "", good: true, hint: "Hover is about 20 percent throttle." },
        { key: "disk", label: "Disk loading", value: 29.4, unit: "g/dm2", good: null, hint: "Total mass over rotor area." },
        { key: "hover", label: "Hover time", value: 7.8, unit: "min", good: null, hint: "Battery usable capacity." },
      ],
      warnings: [],
    },
    wind: {
      vehicle_type: "drone",
      recommended_max_wind_ms: 8.2,
      marginal_max_wind_ms: 13.5,
      summary: "Holds position in a fresh breeze.",
      limits: [lim("Hold-position wind", 8.2, "Tilt the rotors can trade for drag."), lim("Max controllable wind", 13.5, "Past this the drone drifts downwind.")],
      conditions: [
        { situation: "Calm to fresh breeze", verdict: "ok" },
        { situation: "Steady wind up to 49 km/h", verdict: "caution" },
        { situation: "Gusty beyond that", verdict: "risk" },
      ],
      notes: [],
    },
    weaknesses: [],
    materials: [
      { name: "PETG", score: 86, rationale: "Flexes instead of snapping in a crash." },
      { name: "ASA", score: 70, rationale: "Stiffer, more brittle." },
    ],
    recommended_material: materials[1],
    print_settings: {
      material: "PETG",
      part_class: "frame",
      layer_height_mm: 0.2,
      infill_pct: 40,
      walls: 4,
      orientation_hint: "Print arms flat for strength.",
      supports: false,
      nozzle_c: 240,
      bed_c: 75,
      rationale: "Dense walls make the arms crash tolerant.",
    },
    cost: { material: "PETG", printed_mass_g: 96, filament_cost: 2.5, currency: "USD", print_time_h: 4.1, note: "Estimate from printed mass." },
  };
}

export function analysisFor(vehicleType, params) {
  if (vehicleType === "plane") return planeAnalysis(params);
  if (vehicleType === "rocket") return rocketAnalysis(params);
  return droneAnalysis(params);
}
