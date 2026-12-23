// Overlay markers plotted in the same design frame as the vehicle meshes, so
// their positions come straight from the analysis payload (cg_mm / reference_mm).

import { Html, Line } from "@react-three/drei";

import { tok } from "../tokens";

export function CGMarker({
  position,
  radius,
}: {
  position: [number, number, number];
  radius: number;
}) {
  const CG_COLOR = tok("--accent");
  return (
    <mesh position={position}>
      <sphereGeometry args={[radius, 24, 24]} />
      <meshStandardMaterial
        color={CG_COLOR}
        emissive={CG_COLOR}
        emissiveIntensity={0.9}
        metalness={0.1}
        roughness={0.3}
      />
    </mesh>
  );
}

// Neutral point / centre of pressure indicator along the x station line.
export function ReferenceMarker({ x, radius }: { x: number; radius: number }) {
  const REF_COLOR = tok("--text");
  return (
    <mesh position={[x, 0, 0]}>
      <sphereGeometry args={[radius, 20, 20]} />
      <meshStandardMaterial
        color={REF_COLOR}
        emissive={REF_COLOR}
        emissiveIntensity={0.5}
        transparent
        opacity={0.85}
      />
    </mesh>
  );
}

// Forward / right / up cue in world space near the grid corner: three thin
// lines in token colors with mono labels (X forward, Y right, Z up).
export function OrientationAxes({
  size,
  position,
}: {
  size: number;
  position: [number, number, number];
}) {
  const accent = tok("--accent");
  const muted = tok("--muted");
  // World frame: design x -> +x, design y (right) -> -z, design z (up) -> +y.
  const axes: { label: string; end: [number, number, number]; color: string }[] = [
    { label: "X", end: [size, 0, 0], color: accent },
    { label: "Y", end: [0, 0, -size], color: muted },
    { label: "Z", end: [0, size, 0], color: muted },
  ];
  return (
    <group position={position}>
      {axes.map((a) => (
        <group key={a.label}>
          <Line points={[[0, 0, 0], a.end]} color={a.color} lineWidth={1.25} />
          <Html position={a.end} center className="axis-label" style={{ color: a.color }} zIndexRange={[8, 0]}>
            {a.label}
          </Html>
        </group>
      ))}
    </group>
  );
}
