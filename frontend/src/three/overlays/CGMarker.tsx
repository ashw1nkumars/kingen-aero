// Overlay markers plotted in the same design frame as the vehicle meshes, so
// their positions come straight from the analysis payload (cg_mm / reference_mm).

import { Html, Line } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";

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

// Axis letter that hides itself while the camera projects it over the middle of
// the screen, where the model sits.
function AxisLabel({ world, label, color }: { world: THREE.Vector3; label: string; color: string }) {
  const el = useRef<HTMLDivElement>(null);
  const v = useRef(new THREE.Vector3());
  useFrame(({ camera }) => {
    if (!el.current) return;
    v.current.copy(world).project(camera);
    const over = Math.abs(v.current.x) < 0.45 && Math.abs(v.current.y) < 0.4;
    el.current.style.visibility = over ? "hidden" : "visible";
  });
  return (
    <Html position={world} center className="axis-label" style={{ color }} zIndexRange={[8, 0]}>
      <div ref={el}>{label}</div>
    </Html>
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
          <AxisLabel world={new THREE.Vector3(position[0] + a.end[0], position[1] + a.end[1], position[2] + a.end[2])} label={a.label} color={a.color} />
        </group>
      ))}
    </group>
  );
}
