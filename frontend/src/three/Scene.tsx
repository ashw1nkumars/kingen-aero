// The flagship 3D viewer. Renders the correct vehicle mesh plus the CG marker
// in a single group that is (a) recentred on the model bounds and (b) oriented
// so the design z-axis points up in the viewer, then fitted to a target size so
// drones, planes and rockets all frame nicely with the same camera.

import { Grid, OrbitControls } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";

import type { Geometry, WeightBalance } from "../schemas/types";
import { DroneMesh } from "./meshes/DroneMesh";
import { PlaneMesh } from "./meshes/PlaneMesh";
import { RocketMesh } from "./meshes/RocketMesh";
import { CGMarker, OrientationAxes, ReferenceMarker } from "./overlays/CGMarker";

const TARGET_WORLD_SIZE = 7;

interface Fit {
  center: [number, number, number];
  scale: number;
  maxDim: number;
}

function computeFit(g: Geometry): Fit {
  if (g.kind === "drone") {
    const propR = (g.prop_diameter_in * 25.4) / 2;
    const radial = g.arm_length_mm + propR;
    const maxDim = Math.max(2 * radial, g.body_length_mm, g.body_height_mm) || 1;
    return { center: [0, 0, 0], scale: TARGET_WORLD_SIZE / maxDim, maxDim };
  }
  if (g.kind === "plane") {
    const maxDim = Math.max(g.fuselage_length_mm, g.wingspan_mm) || 1;
    return {
      center: [g.fuselage_length_mm / 2, 0, 0],
      scale: TARGET_WORLD_SIZE / maxDim,
      maxDim,
    };
  }
  const totalLen = g.nose_length_mm + g.body_length_mm;
  const radial = g.body_diameter_mm / 2 + g.fin_span_mm;
  const maxDim = Math.max(totalLen, 2 * radial) || 1;
  return {
    center: [totalLen / 2, 0, 0],
    scale: TARGET_WORLD_SIZE / maxDim,
    maxDim,
  };
}

function VehicleMesh({ geometry }: { geometry: Geometry }) {
  switch (geometry.kind) {
    case "drone":
      return <DroneMesh geometry={geometry} />;
    case "plane":
      return <PlaneMesh geometry={geometry} />;
    case "rocket":
      return <RocketMesh geometry={geometry} />;
  }
}

export function Scene({
  geometry,
  weightBalance,
}: {
  geometry: Geometry;
  weightBalance: WeightBalance | null;
}) {
  const fit = computeFit(geometry);
  const markerRadius = fit.maxDim * 0.02;
  const reference = weightBalance?.stability.reference_mm ?? null;

  return (
    <Canvas
      camera={{ position: [7, 5, 9], fov: 42, near: 0.1, far: 200 }}
      dpr={[1, 2]}
      gl={{ antialias: true }}
      style={{ width: "100%", height: "100%", display: "block" }}
    >
      <color attach="background" args={["#0a0b0d"]} />

      <ambientLight intensity={0.6} />
      <directionalLight position={[8, 12, 6]} intensity={1.1} />
      <directionalLight position={[-6, 4, -8]} intensity={0.4} color="#7dd3fc" />
      <pointLight position={[0, 6, 0]} intensity={0.3} />

      <group rotation={[-Math.PI / 2, 0, 0]} scale={fit.scale}>
        <group position={[-fit.center[0], -fit.center[1], -fit.center[2]]}>
          <VehicleMesh geometry={geometry} />
          {weightBalance && (
            <CGMarker position={weightBalance.cg_mm} radius={markerRadius} />
          )}
          {reference !== null && geometry.kind !== "drone" && (
            <ReferenceMarker x={reference} radius={markerRadius * 0.8} />
          )}
        </group>
      </group>

      <Grid
        position={[0, -3.6, 0]}
        args={[24, 24]}
        cellSize={0.6}
        cellThickness={0.6}
        cellColor="#23282f"
        sectionSize={3}
        sectionThickness={1}
        sectionColor="#303743"
        fadeDistance={34}
        fadeStrength={1.2}
        infiniteGrid
      />
      <OrientationAxes size={1.4} position={[-4.4, -3.55, -4.4]} />

      <OrbitControls
        enablePan
        enableDamping
        dampingFactor={0.08}
        target={[0, 0, 0]}
        minDistance={3}
        maxDistance={44}
      />
    </Canvas>
  );
}
