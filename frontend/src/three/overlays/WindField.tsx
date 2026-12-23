// Wind field overlay (M3 Phase 2). A continuously animated flow of air sweeping
// past the model along the wind's travel direction. A single THREE.Points cloud
// drifts downwind every frame and recycles points back to the upwind edge for a
// seamless loop. How hard the wind is (severity = chosen speed / marginal limit)
// drives the whole look:
//   calm  -> nearly still, sparse, faint teal
//   near marginal -> faster, denser, gold
//   unsafe -> fast, dense, strong red
// Positions are advanced in place inside a preallocated Float32Array; nothing is
// allocated per frame and no React state is touched while animating.
//
// Rendered in the design frame (x forward, y right, z up) inside the same scaled
// group as the vehicle, centred on the model so points wash through and around
// it rather than off-screen.

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

import { tok } from "../tokens";

const COUNT = 380;
const MIN_VISIBLE = Math.floor(COUNT * 0.28);

// Point size (screen-space, independent of the group scale) and its growth with
// severity, kept modest so the field reads as haze rather than blobs.
const SIZE_BASE = 0.1;
const SIZE_GAIN = 0.08;

// Lazily read from the design tokens so the flow field shares the UI palette.
let palette: { CALM: THREE.Color; WARN: THREE.Color; BAD: THREE.Color } | null = null;
function getPalette() {
  if (!palette) {
    palette = {
      CALM: new THREE.Color(tok("--accent")),
      WARN: new THREE.Color(tok("--marginal")),
      BAD: new THREE.Color(tok("--unstable")),
    };
  }
  return palette;
}

// Mutates `out` in place. Teal while calm, warming to gold by the marginal
// limit (severity 1), then to red past it. `recRatio` (recommended / marginal)
// marks where the numeric verdict leaves the stable band, so the colour warms in
// step with the badge in the wind panel.
function flowColor(out: THREE.Color, sev: number, recRatio: number): void {
  const { CALM, WARN, BAD } = getPalette();
  const amberAt = Math.min(Math.max(recRatio, 0.35), 0.95);
  if (sev <= amberAt) {
    const t = amberAt > 0 ? sev / amberAt : 1;
    out.copy(CALM).lerp(WARN, 0.35 * t);
  } else if (sev <= 1) {
    const t = (sev - amberAt) / Math.max(1 - amberAt, 0.001);
    out.copy(CALM).lerp(WARN, 0.35 + 0.65 * t);
  } else {
    out.copy(WARN).lerp(BAD, Math.min((sev - 1) / 0.3, 1));
  }
}

// Soft round sprite (white, so the material colour tints it) built once so the
// points render as gentle motes instead of hard squares.
function makeSprite(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, "hsl(0 0% 100% / 1)");
    g.addColorStop(0.35, "hsl(0 0% 100% / 0.85)");
    g.addColorStop(1, "hsl(0 0% 100% / 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

// Per-point layout, fixed once per model size. `along` is the mutable phase down
// the flow axis; `across` / `vert` are the fixed lateral and vertical offsets.
interface Field {
  positions: Float32Array;
  along: Float32Array;
  across: Float32Array;
  vert: Float32Array;
  jitter: Float32Array;
  L: number;
}

function buildField(extent: number): Field {
  const L = extent * 1.35; // half-span along the flow (down/upwind reach)
  const W = extent * 1.05; // half-span across the flow
  const zMin = -extent * 0.55;
  const zMax = extent * 0.8;
  const positions = new Float32Array(COUNT * 3);
  const along = new Float32Array(COUNT);
  const across = new Float32Array(COUNT);
  const vert = new Float32Array(COUNT);
  const jitter = new Float32Array(COUNT);
  for (let i = 0; i < COUNT; i++) {
    const a = (Math.random() * 2 - 1) * L;
    const u = (Math.random() * 2 - 1) * W;
    const w = zMin + Math.random() * (zMax - zMin);
    along[i] = a;
    across[i] = u;
    vert[i] = w;
    jitter[i] = 0.7 + Math.random() * 0.6;
    // Seed with a +x flow so the first painted frame is already laid out.
    positions[i * 3] = a;
    positions[i * 3 + 1] = u;
    positions[i * 3 + 2] = w;
  }
  return { positions, along, across, vert, jitter, L };
}

export function WindField({
  flowDir,
  center,
  windSpeedMs,
  marginalMs,
  recommendedMs,
  extent,
}: {
  flowDir: THREE.Vector3; // horizontal unit vector the wind travels along
  center: [number, number, number]; // model centre in the design frame
  windSpeedMs: number;
  marginalMs: number;
  recommendedMs: number;
  extent: number;
}) {
  const pointsRef = useRef<THREE.Points>(null);
  const matRef = useRef<THREE.PointsMaterial>(null);

  const sprite = useMemo(makeSprite, []);
  const field = useMemo(() => buildField(Math.max(extent, 0.001)), [extent]);

  useEffect(() => () => sprite.dispose(), [sprite]);

  useFrame((_state, delta) => {
    const pts = pointsRef.current;
    const mat = matRef.current;
    if (!pts || !mat) return;

    // Flow direction as a normalised horizontal basis (f along, p across).
    let fx = flowDir.x;
    let fy = flowDir.y;
    const len = Math.hypot(fx, fy);
    if (len < 1e-6 || extent <= 0) {
      pts.visible = false;
      return;
    }
    fx /= len;
    fy /= len;
    const px = -fy;
    const py = fx;

    const sev = Math.min(Math.max(windSpeedMs / Math.max(marginalMs, 0.001), 0), 1.3);
    if (sev < 0.03) {
      // Calm air: nothing worth drawing.
      pts.visible = false;
      return;
    }
    pts.visible = true;

    const { positions, along, across, vert, jitter, L } = field;
    const span = 2 * L;
    const d = Math.min(delta, 0.05);
    const speed = extent * (0.35 + 1.25 * sev); // design-mm per second along flow

    for (let i = 0; i < COUNT; i++) {
      // Advance the phase and wrap it back into [-L, L) for a seamless loop.
      let a = along[i] + speed * jitter[i] * d + L;
      a %= span;
      if (a < 0) a += span;
      a -= L;
      along[i] = a;
      const u = across[i];
      positions[i * 3] = fx * a + px * u;
      positions[i * 3 + 1] = fy * a + py * u;
      positions[i * 3 + 2] = vert[i];
    }
    const posAttr = pts.geometry.getAttribute("position") as THREE.BufferAttribute;
    posAttr.needsUpdate = true;

    // More points and more opacity as it gets rougher; more visible past marginal.
    const visible = Math.floor(COUNT * (0.3 + (0.7 * Math.min(sev, 1.3)) / 1.3));
    pts.geometry.setDrawRange(0, Math.max(MIN_VISIBLE, Math.min(visible, COUNT)));

    flowColor(mat.color, sev, recommendedMs / Math.max(marginalMs, 0.001));
    mat.opacity = 0.14 + 0.5 * Math.min(sev, 1) + 0.14 * Math.max(sev - 1, 0);
    mat.size = SIZE_BASE + SIZE_GAIN * sev;
  });

  return (
    <group position={center}>
      <points ref={pointsRef} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            count={COUNT}
            array={field.positions}
            itemSize={3}
          />
        </bufferGeometry>
        <pointsMaterial
          ref={matRef}
          map={sprite}
          color={getPalette().CALM}
          transparent
          opacity={0.2}
          size={SIZE_BASE}
          sizeAttenuation
          depthWrite={false}
          toneMapped={false}
        />
      </points>
    </group>
  );
}
