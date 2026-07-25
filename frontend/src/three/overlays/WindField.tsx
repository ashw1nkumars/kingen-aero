// Wind field overlay (M3 Phase 2). A small lattice of parallel arrows drifting
// across the scene in the wind's flow direction. Length, opacity and colour all
// scale with how hard the chosen wind is relative to the marginal limit:
//   calm  -> short, faint cyan
//   near marginal -> longer, amber
//   unsafe -> long, strong red
// Rendered in the design frame (x forward, y right, z up) inside the same
// scaled group as the vehicle, so millimetre sizes track the model.

import * as THREE from "three";

const UP = new THREE.Vector3(0, 1, 0);

const CALM = new THREE.Color("#7dd3fc"); // --accent-hi
const WARN = new THREE.Color("#fbbf24"); // --warn
const BAD = new THREE.Color("#f87171"); // --bad

// Colour by verdict band so the field matches the numeric badge exactly:
// cyan while stable, amber once marginal, deepening to red past the limit.
// `recRatio` is recommended/marginal, i.e. where the verdict flips to marginal.
function windColor(sev: number, recRatio: number): THREE.Color {
  if (sev <= recRatio) return CALM.clone();
  if (sev <= 1) return WARN.clone();
  return WARN.clone().lerp(BAD, Math.min(1, (sev - 1) / 0.4));
}

function Streamline({
  center,
  euler,
  length,
  radius,
  color,
  opacity,
}: {
  center: [number, number, number];
  euler: [number, number, number];
  length: number;
  radius: number;
  color: THREE.Color;
  opacity: number;
}) {
  const shaft = length * 0.74;
  const head = length * 0.26;
  return (
    <group position={center} rotation={euler}>
      <mesh position={[0, shaft / 2 - length / 2, 0]}>
        <cylinderGeometry args={[radius, radius, shaft, 8]} />
        <meshBasicMaterial color={color} transparent opacity={opacity} depthWrite={false} />
      </mesh>
      <mesh position={[0, shaft + head / 2 - length / 2, 0]}>
        <coneGeometry args={[radius * 2.6, head, 12]} />
        <meshBasicMaterial color={color} transparent opacity={opacity} depthWrite={false} />
      </mesh>
    </group>
  );
}

export function WindField({
  flowDir,
  severity,
  recRatio,
  extent,
}: {
  flowDir: THREE.Vector3;
  severity: number;
  recRatio: number;
  extent: number;
}) {
  // Calm air: nothing to draw.
  if (severity < 0.02 || extent <= 0) return null;

  const flow = flowDir.clone().setZ(0).normalize();
  if (flow.lengthSq() === 0) return null;
  const euler: [number, number, number] = (() => {
    const q = new THREE.Quaternion().setFromUnitVectors(UP, flow);
    const e = new THREE.Euler().setFromQuaternion(q);
    return [e.x, e.y, e.z];
  })();

  // Horizontal axis perpendicular to the flow, to lay lanes side by side.
  const perp = new THREE.Vector3(-flow.y, flow.x, 0).normalize();

  const color = windColor(severity, recRatio);
  const sev = Math.min(severity, 1.3);
  const length = extent * (0.16 + 0.42 * sev);
  const radius = Math.max(length * 0.05, extent * 0.008);
  const opacity = 0.12 + 0.6 * sev;

  const lanes = [-1, -0.5, 0, 0.5, 1];
  const stations = [-0.85, 0.05, 0.95];
  const heights = [-0.18 * extent, 0.32 * extent];

  const arrows: {
    key: string;
    center: [number, number, number];
  }[] = [];
  heights.forEach((h, hi) => {
    lanes.forEach((lo, li) => {
      stations.forEach((so, si) => {
        const px = perp.x * lo * extent + flow.x * so * extent;
        const py = perp.y * lo * extent + flow.y * so * extent;
        arrows.push({
          key: `${hi}-${li}-${si}`,
          center: [px, py, h],
        });
      });
    });
  });

  return (
    <group>
      {arrows.map((a) => (
        <Streamline
          key={a.key}
          center={a.center}
          euler={euler}
          length={length}
          radius={radius}
          color={color}
          opacity={opacity}
        />
      ))}
    </group>
  );
}
