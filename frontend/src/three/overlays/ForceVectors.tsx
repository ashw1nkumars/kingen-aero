// Force vector overlay (M3 Phase 2). A few labelled arrows anchored at the CG
// that sketch the forces acting on the vehicle in the chosen wind. Directions
// are vehicle-appropriate; the drag arrow grows with wind strength so the
// increasing load is legible. All arrows live in the design frame (x forward,
// y right, z up) inside the scaled group, alongside the CG marker.

import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";

import type { VehicleType } from "../../schemas/types";
import { tok } from "../tokens";

const UP = new THREE.Vector3(0, 1, 0);


interface Force {
  key: string;
  origin: [number, number, number];
  dir: THREE.Vector3;
  length: number;
  color: string;
  label: string;
  // Non-zero on the drag arrow: amplitude of a gentle length pulse that hints at
  // the rising aerodynamic load as the wind picks up.
  pulse?: number;
}

function eulerFor(dir: THREE.Vector3): [number, number, number] {
  const q = new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize());
  const e = new THREE.Euler().setFromQuaternion(q);
  return [e.x, e.y, e.z];
}

function ForceArrow({ force, radius }: { force: Force; radius: number }) {
  const { origin, dir, length, color, label, pulse = 0 } = force;
  const shaftRef = useRef<THREE.Group>(null);
  const d = dir.clone().normalize();
  // Labels sit a fixed distance beyond the arrow tip, along the arrow.
  const gap = radius * 10;
  // Same-direction arrows (thrust and drag on a rocket) get their labels
  // separated vertically so they never stack.
  const lift = force.key === "drag" ? -radius * 12 : force.key === "weathercock" ? radius * 12 : 0;
  // Slim shaft, small cone head: a thin cylinder capped by a compact cone.
  const shaft = length * 0.82;
  const head = length * 0.18;
  const tip: [number, number, number] = [
    origin[0] + d.x * length,
    origin[1] + d.y * length,
    origin[2] + d.z * length,
  ];

  // Subtle length pulse along the arrow axis (local +y), from the origin outward.
  useFrame((state) => {
    const g = shaftRef.current;
    if (!g) return;
    g.scale.y = pulse > 0 ? 1 + pulse * Math.sin(state.clock.elapsedTime * 3.2) : 1;
  });

  return (
    <group>
      <group position={origin} rotation={eulerFor(d)}>
        <group ref={shaftRef}>
          <mesh position={[0, shaft / 2, 0]}>
            <cylinderGeometry args={[radius, radius, shaft, 8]} />
            <meshStandardMaterial
              color={color}
              emissive={color}
              emissiveIntensity={0.5}
              roughness={0.45}
            />
          </mesh>
          <mesh position={[0, shaft + head / 2, 0]}>
            <coneGeometry args={[radius * 3, head, 14]} />
            <meshStandardMaterial
              color={color}
              emissive={color}
              emissiveIntensity={0.5}
              roughness={0.45}
            />
          </mesh>
        </group>
      </group>
      <Html
        position={[tip[0] + d.x * gap, tip[1] + d.y * gap, tip[2] + d.z * gap + lift]}
        center
        className="force-label"
        style={{ color }}
        zIndexRange={[8, 0]}
      >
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
  const MUTED = tok("--muted");
  const ACCENT = tok("--accent");
  const ACCENT_HI = tok("--text");
  const WARN = tok("--text");

  const sev = Math.min(severity, 1.3);
  const horizFrom = fromDir.clone().setZ(0).normalize();
  const horizFlow = flowDir.clone().setZ(0).normalize();
  const dragLen = baseLength * (0.35 + 0.9 * sev);
  // Gentle pulse amplitude for the drag arrow, growing a touch with severity.
  const dragPulse = 0.05 + 0.05 * sev;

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
      pulse: dragPulse,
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
      pulse: dragPulse,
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
      pulse: dragPulse,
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

  const radius = baseLength * 0.013;

  return (
    <group>
      {forces.map((f) => (
        <ForceArrow key={f.key} force={f} radius={radius} />
      ))}
    </group>
  );
}
