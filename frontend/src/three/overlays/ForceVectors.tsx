// Force vector overlay (M3 Phase 2). A few labelled arrows anchored at the CG
// that sketch the forces acting on the vehicle in the chosen wind. Directions
// are vehicle-appropriate; the drag arrow grows with wind strength so the
// increasing load is legible. All arrows live in the design frame (x forward,
// y right, z up) inside the scaled group, alongside the CG marker.

import { Html } from "@react-three/drei";
import * as THREE from "three";

import type { VehicleType } from "../../schemas/types";

const UP = new THREE.Vector3(0, 1, 0);

const MUTED = "#9aa3ad"; // --muted
const ACCENT = "#38bdf8"; // --accent
const ACCENT_HI = "#7dd3fc"; // --accent-hi
const WARN = "#fbbf24"; // --warn

interface Force {
  key: string;
  origin: [number, number, number];
  dir: THREE.Vector3;
  length: number;
  color: string;
  label: string;
}

function eulerFor(dir: THREE.Vector3): [number, number, number] {
  const q = new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize());
  const e = new THREE.Euler().setFromQuaternion(q);
  return [e.x, e.y, e.z];
}

function ForceArrow({ force, radius }: { force: Force; radius: number }) {
  const { origin, dir, length, color, label } = force;
  const d = dir.clone().normalize();
  const shaft = length * 0.76;
  const head = length * 0.24;
  const tip: [number, number, number] = [
    origin[0] + d.x * length,
    origin[1] + d.y * length,
    origin[2] + d.z * length,
  ];
  return (
    <group>
      <group position={origin} rotation={eulerFor(d)}>
        <mesh position={[0, shaft / 2, 0]}>
          <cylinderGeometry args={[radius, radius, shaft, 10]} />
          <meshStandardMaterial
            color={color}
            emissive={color}
            emissiveIntensity={0.55}
            roughness={0.4}
          />
        </mesh>
        <mesh position={[0, shaft + head / 2, 0]}>
          <coneGeometry args={[radius * 2.6, head, 14]} />
          <meshStandardMaterial
            color={color}
            emissive={color}
            emissiveIntensity={0.55}
            roughness={0.4}
          />
        </mesh>
      </group>
      <Html position={tip} center className="force-label" style={{ color }} zIndexRange={[8, 0]}>
        {label}
      </Html>
    </group>
  );
}

export function ForceVectors({
  vehicleType,
  cg,
  fromDir,
  flowDir,
  severity,
  baseLength,
}: {
  vehicleType: VehicleType;
  cg: [number, number, number];
  fromDir: THREE.Vector3;
  flowDir: THREE.Vector3;
  severity: number;
  baseLength: number;
}) {
  if (baseLength <= 0) return null;

  const sev = Math.min(severity, 1.3);
  const horizFrom = fromDir.clone().setZ(0).normalize();
  const horizFlow = flowDir.clone().setZ(0).normalize();
  const dragLen = baseLength * (0.35 + 0.9 * sev);

  const forces: Force[] = [
    {
      key: "weight",
      origin: cg,
      dir: new THREE.Vector3(0, 0, -1),
      length: baseLength,
      color: MUTED,
      label: "Weight",
    },
  ];

  if (vehicleType === "drone") {
    const tiltK = 0.45 * sev;
    forces.push({
      key: "thrust",
      origin: cg,
      dir: new THREE.Vector3(horizFrom.x * tiltK, horizFrom.y * tiltK, 1),
      length: baseLength,
      color: ACCENT,
      label: "Thrust",
    });
    forces.push({
      key: "drag",
      origin: cg,
      dir: horizFlow,
      length: dragLen,
      color: WARN,
      label: "Drag",
    });
  } else if (vehicleType === "plane") {
    forces.push({
      key: "lift",
      origin: cg,
      dir: new THREE.Vector3(0, 0, 1),
      length: baseLength,
      color: ACCENT_HI,
      label: "Lift",
    });
    forces.push({
      key: "thrust",
      origin: cg,
      dir: new THREE.Vector3(1, 0, 0),
      length: baseLength * 0.85,
      color: ACCENT,
      label: "Thrust",
    });
    forces.push({
      key: "drag",
      origin: cg,
      dir: new THREE.Vector3(-1, 0, 0),
      length: dragLen,
      color: WARN,
      label: "Drag",
    });
  } else {
    // rocket: thrust along the body toward the nose (design -x), drag downwind,
    // plus a weathercock cue near the nose turning into the wind.
    forces.push({
      key: "thrust",
      origin: cg,
      dir: new THREE.Vector3(-1, 0, 0),
      length: baseLength,
      color: ACCENT,
      label: "Thrust",
    });
    forces.push({
      key: "drag",
      origin: cg,
      dir: horizFlow,
      length: dragLen,
      color: WARN,
      label: "Drag",
    });
    forces.push({
      key: "weathercock",
      origin: [0, 0, 0],
      dir: horizFrom,
      length: baseLength * (0.5 + 0.4 * sev),
      color: ACCENT_HI,
      label: "Weathercock",
    });
  }

  const radius = baseLength * 0.022;

  return (
    <group>
      {forces.map((f) => (
        <ForceArrow key={f.key} force={f} radius={radius} />
      ))}
    </group>
  );
}
