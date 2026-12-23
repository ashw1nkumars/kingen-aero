// Drone mesh, built directly in the design coordinate frame:
//   x = forward, y = right, z = up, origin at the body center.
// The scene wraps this group in a scale + orientation transform, so meshes
// here use raw millimetre dimensions and share the frame of `position_mm`.

import * as THREE from "three";

import { tok } from "../tokens";
import type { DroneGeometry } from "../../schemas/types";


const IN_TO_MM = 25.4;

export function DroneMesh({ geometry }: { geometry: DroneGeometry }) {
  const BODY = tok("--mesh-body");
  const ARM = tok("--mesh-dark");
  const MOTOR = tok("--mesh-light");
  const PROP = tok("--muted");
  const {
    arm_length_mm,
    num_rotors,
    body_width_mm,
    body_length_mm,
    body_height_mm,
    prop_diameter_in,
  } = geometry;

  const propRadius = (prop_diameter_in * IN_TO_MM) / 2;
  const armThickness = Math.max(6, body_width_mm * 0.06);
  const motorHeight = Math.max(10, body_height_mm * 0.9);

  const arms = Array.from({ length: Math.max(1, Math.round(num_rotors)) }, (_, i) => {
    const angle = (2 * Math.PI * i) / num_rotors + Math.PI / num_rotors;
    return {
      i,
      angle,
      tipX: Math.cos(angle) * arm_length_mm,
      tipY: Math.sin(angle) * arm_length_mm,
    };
  });

  return (
    <group>
      <mesh>
        <boxGeometry args={[body_length_mm, body_width_mm, body_height_mm]} />
        <meshStandardMaterial color={BODY} metalness={0.15} roughness={0.35} />
      </mesh>

      {arms.map(({ i, angle, tipX, tipY }) => (
        <group key={i}>
          <mesh position={[tipX / 2, tipY / 2, 0]} rotation={[0, 0, angle]}>
            <boxGeometry args={[arm_length_mm, armThickness, armThickness]} />
            <meshStandardMaterial color={ARM} metalness={0.15} roughness={0.5} />
          </mesh>

          <mesh position={[tipX, tipY, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry
              args={[armThickness * 0.9, armThickness * 0.9, motorHeight, 20]}
            />
            <meshStandardMaterial
              color={MOTOR}
              metalness={0.15}
              roughness={0.3}
              emissive={MOTOR}
              emissiveIntensity={0.15}
            />
          </mesh>

          <mesh position={[tipX, tipY, motorHeight / 2]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[propRadius, propRadius, 2, 32]} />
            <meshStandardMaterial
              color={PROP}
              metalness={0.2}
              roughness={0.6}
              transparent
              opacity={0.22}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}
