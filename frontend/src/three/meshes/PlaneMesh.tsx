// Plane mesh in the design frame:
//   x = station from nose (nose at x=0, tail at fuselage_length_mm),
//   y = span (right positive), z = up.

import { tok } from "../tokens";
import type { PlaneGeometry } from "../../schemas/types";


export function PlaneMesh({ geometry }: { geometry: PlaneGeometry }) {
  const FUS = tok("--mesh-body");
  const WING = tok("--mesh-dark");
  const FIN = tok("--mesh-light");
  const {
    wingspan_mm,
    wing_chord_mm,
    wing_le_from_nose_mm,
    fuselage_length_mm,
    fuselage_diameter_mm,
    tail_span_mm,
    tail_chord_mm,
    tail_le_from_nose_mm,
  } = geometry;

  const r = fuselage_diameter_mm / 2;
  const surfThickness = Math.max(5, fuselage_diameter_mm * 0.15);
  const finHeight = Math.max(fuselage_diameter_mm * 1.6, tail_span_mm * 0.35);
  const finChord = tail_chord_mm;
  const finX = tail_le_from_nose_mm + finChord / 2;

  return (
    <group>
      {/* Fuselage: cylinder laid along x. */}
      <mesh position={[fuselage_length_mm / 2, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[r, r, fuselage_length_mm, 28]} />
        <meshStandardMaterial color={FUS} metalness={0.15} roughness={0.4} />
      </mesh>

      {/* Nose cap. */}
      <mesh position={[r * 0.4, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <sphereGeometry args={[r, 24, 16]} />
        <meshStandardMaterial color={FUS} metalness={0.15} roughness={0.4} />
      </mesh>

      {/* Main wing. */}
      <mesh position={[wing_le_from_nose_mm + wing_chord_mm / 2, 0, 0]}>
        <boxGeometry args={[wing_chord_mm, wingspan_mm, surfThickness]} />
        <meshStandardMaterial color={WING} metalness={0.15} roughness={0.5} />
      </mesh>

      {/* Horizontal tail. */}
      <mesh position={[tail_le_from_nose_mm + tail_chord_mm / 2, 0, 0]}>
        <boxGeometry args={[tail_chord_mm, tail_span_mm, surfThickness * 0.8]} />
        <meshStandardMaterial color={WING} metalness={0.15} roughness={0.5} />
      </mesh>

      {/* Vertical fin near the tail. */}
      <mesh position={[finX, 0, finHeight / 2]}>
        <boxGeometry args={[finChord, surfThickness * 0.8, finHeight]} />
        <meshStandardMaterial
          color={FIN}
          metalness={0.15}
          roughness={0.4}
          emissive={FIN}
          emissiveIntensity={0.06}
        />
      </mesh>
    </group>
  );
}
