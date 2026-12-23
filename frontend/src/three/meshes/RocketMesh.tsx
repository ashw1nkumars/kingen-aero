// Rocket mesh in the design frame:
//   x = station from nose (tip at x=0, aft at nose_length_mm + body_length_mm),
//   radial around the x-axis. Renders lying horizontally along x.

import { useEffect, useMemo } from "react";
import * as THREE from "three";

import { tok } from "../tokens";
import type { RocketGeometry } from "../../schemas/types";


// One trapezoidal fin as a flat quad in the x-r plane (radial along +z).
function makeFinGeometry(
  r0: number,
  xRootLe: number,
  finRoot: number,
  finTip: number,
  finSpan: number,
  finSweep: number,
): THREE.BufferGeometry {
  const xRootTe = xRootLe + finRoot;
  const tipLeX = xRootLe + finSweep;
  const tipTeX = tipLeX + finTip;
  const rTip = r0 + finSpan;

  const v0: [number, number, number] = [xRootLe, 0, r0];
  const v1: [number, number, number] = [xRootTe, 0, r0];
  const v2: [number, number, number] = [tipTeX, 0, rTip];
  const v3: [number, number, number] = [tipLeX, 0, rTip];

  const positions = new Float32Array([
    ...v0,
    ...v1,
    ...v2,
    ...v0,
    ...v2,
    ...v3,
  ]);

  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geom.computeVertexNormals();
  return geom;
}

export function RocketMesh({ geometry }: { geometry: RocketGeometry }) {
  const NOSE = tok("--mesh-light");
  const BODY = tok("--mesh-body");
  const FIN = tok("--mesh-dark");
  const {
    body_diameter_mm,
    body_length_mm,
    nose_length_mm,
    num_fins,
    fin_root_mm,
    fin_tip_mm,
    fin_span_mm,
    fin_sweep_mm,
  } = geometry;

  const r0 = body_diameter_mm / 2;
  const totalLen = nose_length_mm + body_length_mm;
  const xRootLe = totalLen - fin_root_mm;

  const finGeom = useMemo(
    () => makeFinGeometry(r0, xRootLe, fin_root_mm, fin_tip_mm, fin_span_mm, fin_sweep_mm),
    [r0, xRootLe, fin_root_mm, fin_tip_mm, fin_span_mm, fin_sweep_mm],
  );

  useEffect(() => () => finGeom.dispose(), [finGeom]);

  const fins = Array.from({ length: Math.max(1, Math.round(num_fins)) }, (_, i) => ({
    i,
    angle: (2 * Math.PI * i) / num_fins,
  }));

  return (
    <group>
      {/* Nose cone: apex at x=0, base at x=nose_length_mm. */}
      <mesh position={[nose_length_mm / 2, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <coneGeometry args={[r0, nose_length_mm, 28]} />
        <meshStandardMaterial color={NOSE} metalness={0.15} roughness={0.35} />
      </mesh>

      {/* Body tube. */}
      <mesh position={[nose_length_mm + body_length_mm / 2, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[r0, r0, body_length_mm, 28]} />
        <meshStandardMaterial color={BODY} metalness={0.15} roughness={0.4} />
      </mesh>

      {/* Fins arrayed radially around the aft body. */}
      {fins.map(({ i, angle }) => (
        <mesh key={i} geometry={finGeom} rotation={[angle, 0, 0]}>
          <meshStandardMaterial
            color={FIN}
            metalness={0.15}
            roughness={0.45}
            emissive={FIN}
            emissiveIntensity={0.05}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
    </group>
  );
}
