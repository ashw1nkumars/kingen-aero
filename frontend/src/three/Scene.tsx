// The flagship 3D viewer. Renders the correct vehicle mesh plus the CG marker
// in a single group that is (a) recentred on the model bounds and (b) oriented
// so the design z-axis points up in the viewer, then fitted to a target size so
// drones, planes and rockets all frame nicely with the same camera.

import { Grid, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useRef } from "react";
import * as THREE from "three";

import type { Geometry, VehicleType, WeightBalance, WindEnvelope } from "../schemas/types";
import { DroneMesh } from "./meshes/DroneMesh";
import { PlaneMesh } from "./meshes/PlaneMesh";
import { RocketMesh } from "./meshes/RocketMesh";
import { UploadedMesh } from "./meshes/UploadedMesh";
import { CGMarker, OrientationAxes, ReferenceMarker } from "./overlays/CGMarker";
import { DimensionLines } from "./overlays/Dimensions";
import type { Extent } from "./overlays/Dimensions";
import { tok } from "./tokens";
import { ForceVectors } from "./overlays/ForceVectors";
import { WindField } from "./overlays/WindField";

const TARGET_WORLD_SIZE = 7;

// Cap on how far the model leans/turns in wind, reached a little past marginal.
const MAX_TILT = THREE.MathUtils.degToRad(30);
const MAX_CRAB = THREE.MathUtils.degToRad(18);
const MAX_BANK = THREE.MathUtils.degToRad(12);
const MAX_WEATHERCOCK = THREE.MathUtils.degToRad(28);

export type ViewPreset = "top" | "side" | "front" | "iso";

// Camera positions in world space (design x forward -> +x, up -> +y, design y
// right -> -z). Side looks from the left of the vehicle so the nose points right.
const VIEW_POSITIONS: Record<ViewPreset, [number, number, number]> = {
  top: [0, 14, 0.4],
  side: [0, 0, 14],
  front: [14, 0, 0],
  iso: [8.5, 6, 11],
};

// Moves the camera to the chosen preset with a short ease; user orbiting after
// the move is untouched. `nonce` lets the same preset be re-applied.
function CameraRig({ view, nonce }: { view: ViewPreset; nonce: number }) {
  const camera = useThree((st) => st.camera);
  const controls = useThree((st) => st.controls) as { update?: () => void } | null;
  const goal = useRef<THREE.Vector3 | null>(null);

  useEffect(() => {
    if (nonce === 0) return;
    goal.current = new THREE.Vector3(...VIEW_POSITIONS[view]);
  }, [view, nonce]);

  useFrame((_, dt) => {
    const g = goal.current;
    if (!g) return;
    camera.position.lerp(g, 1 - Math.exp(-Math.min(dt, 0.05) * 9));
    if (camera.position.distanceTo(g) < 0.02) {
      camera.position.copy(g);
      goal.current = null;
    }
    camera.lookAt(0, 0, 0);
    controls?.update?.();
  });
  return null;
}

// Axis-aligned extent of the model in the design frame, for the dimension lines.
function modelExtent(g: Geometry, bbox: number[] | null, isUpload: boolean): Extent {
  if (isUpload && bbox && bbox.length >= 6) {
    return { xMin: bbox[0], xMax: bbox[3], yMin: bbox[1], yMax: bbox[4] };
  }
  if (g.kind === "drone") {
    const radial = g.arm_length_mm + (g.prop_diameter_in * 25.4) / 2;
    return { xMin: -radial, xMax: radial, yMin: -radial, yMax: radial };
  }
  if (g.kind === "plane") {
    return { xMin: 0, xMax: g.fuselage_length_mm, yMin: -g.wingspan_mm / 2, yMax: g.wingspan_mm / 2 };
  }
  const total = g.nose_length_mm + g.body_length_mm;
  const radial = g.body_diameter_mm / 2 + g.fin_span_mm;
  return { xMin: 0, xMax: total, yMin: -radial, yMax: radial };
}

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

// Fit for an uploaded mesh, driven by its bounding box (params.mesh.bbox_mm).
// The box arrives either as [minx, miny, minz, maxx, maxy, maxz] or as extents
// [sx, sy, sz]; both are handled. Recentring on the box midpoint (~origin, as
// the mesh is centred server-side) shifts the CG marker and overlays by the
// same amount, so they stay aligned, and scaling the largest span to the same
// TARGET_WORLD_SIZE frames imports with the same fixed camera as parametrics.
function computeUploadFit(bbox: number[]): Fit {
  let center: [number, number, number] = [0, 0, 0];
  let sx = 1;
  let sy = 1;
  let sz = 1;
  if (bbox.length >= 6) {
    sx = bbox[3] - bbox[0];
    sy = bbox[4] - bbox[1];
    sz = bbox[5] - bbox[2];
    center = [(bbox[0] + bbox[3]) / 2, (bbox[1] + bbox[4]) / 2, (bbox[2] + bbox[5]) / 2];
  } else if (bbox.length >= 3) {
    sx = bbox[0];
    sy = bbox[1];
    sz = bbox[2];
  }
  const maxDim = Math.max(Math.abs(sx), Math.abs(sy), Math.abs(sz)) || 1;
  return { center, scale: TARGET_WORLD_SIZE / maxDim, maxDim };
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

// Resolved live-wind inputs for the 3D response, all in the design frame.
interface WindSim {
  type: VehicleType;
  fromDir: THREE.Vector3; // horizontal unit vector toward the wind source
  flowDir: THREE.Vector3; // horizontal unit vector the wind travels along
  severity: number; // chosen speed / marginal limit
  recRatio: number; // recommended / marginal limit
}

// Target attitude the vehicle settles into for a given wind. Magnitude scales
// with severity (reaching the cap just past marginal); direction is
// vehicle-appropriate: drones lean into the wind, planes crab + bank, rockets
// weathercock toward the crosswind.
function responseQuaternion(sim: WindSim): THREE.Quaternion {
  const q = new THREE.Quaternion();
  const gain = Math.min(1, sim.severity / 1.15);
  if (gain <= 0) return q;
  const theta = Math.atan2(sim.fromDir.y, sim.fromDir.x);
  const cross = Math.sin(theta); // sideways component of the wind source

  if (sim.type === "drone") {
    // Lean the top toward the wind source about the horizontal axis up x from.
    const axis = new THREE.Vector3(-sim.fromDir.y, sim.fromDir.x, 0).normalize();
    q.setFromAxisAngle(axis, MAX_TILT * gain);
  } else if (sim.type === "plane") {
    const yaw = new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(0, 0, 1),
      MAX_CRAB * cross * gain,
    );
    const roll = new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(1, 0, 0),
      MAX_BANK * cross * gain,
    );
    q.multiplyQuaternions(yaw, roll);
  } else {
    q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), MAX_WEATHERCOCK * cross * gain);
  }
  return q;
}

// Smoothly slerps the wrapped mesh toward the wind-response attitude, pivoting
// about the CG so the CG marker and force arrows stay anchored.
function WindResponse({
  target,
  pivot,
  children,
}: {
  target: THREE.Quaternion;
  pivot: [number, number, number];
  children: React.ReactNode;
}) {
  const ref = useRef<THREE.Group>(null);
  const targetRef = useRef(target);
  targetRef.current = target;

  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    // Frame-rate independent smoothing toward the target attitude.
    const k = 1 - Math.pow(0.0015, Math.min(dt, 0.05));
    g.quaternion.slerp(targetRef.current, k);
  });

  return (
    <group position={pivot}>
      <group ref={ref}>
        <group position={[-pivot[0], -pivot[1], -pivot[2]]}>{children}</group>
      </group>
    </group>
  );
}

export function Scene({
  geometry,
  weightBalance,
  windEnvelope,
  windSpeedMs,
  windDirDeg,
  source = "parametric",
  designId = null,
  meshBbox = null,
  view = "iso",
  viewNonce = 0,
  windOn = true,
}: {
  geometry: Geometry;
  weightBalance: WeightBalance | null;
  windEnvelope?: WindEnvelope | null;
  windSpeedMs?: number;
  windDirDeg?: number;
  source?: "parametric" | "upload";
  designId?: number | null;
  meshBbox?: number[] | null;
  view?: ViewPreset;
  viewNonce?: number;
  windOn?: boolean;
}) {
  // Uploaded designs render the actual mesh in place of the parametric vehicle;
  // everything else in the scene (grid, lights, CG marker, wind field, force
  // vectors, tilt) is shared. The fit comes from the mesh bounds when known.
  const uploadId = source === "upload" ? designId : null;
  const fit =
    uploadId !== null && meshBbox ? computeUploadFit(meshBbox) : computeFit(geometry);
  const markerRadius = fit.maxDim * 0.02;
  const reference = weightBalance?.stability.reference_mm ?? null;
  const cg: [number, number, number] = weightBalance?.cg_mm ?? [0, 0, 0];

  // Wind direction is a compass bearing the wind blows FROM (0 deg = headwind):
  // `fromDir` points toward the source, `flowDir` is where the air travels. Both
  // are horizontal unit vectors in the design frame and depend only on the
  // bearing, so they are always defined for the animated flow field.
  const theta = THREE.MathUtils.degToRad(windDirDeg ?? 0);
  const fromDir = new THREE.Vector3(Math.cos(theta), Math.sin(theta), 0);
  const flowDir = fromDir.clone().negate();

  // Marginal / recommended limits drive severity. Absent an envelope the flow
  // field falls back to a sensible marginal so the wind speed still reads.
  const marginalMs = windEnvelope?.marginal_max_wind_ms ?? 12;
  const recommendedMs = windEnvelope?.recommended_max_wind_ms ?? marginalMs * 0.7;

  // The model tilt and the force arrows only engage with a real envelope, so the
  // vehicle sits neutral (and no force vectors show) until the analysis lands.
  let sim: WindSim | null = null;
  if (windOn && windEnvelope && windEnvelope.marginal_max_wind_ms > 0) {
    sim = {
      type: geometry.kind,
      fromDir,
      flowDir,
      severity: (windSpeedMs ?? 0) / windEnvelope.marginal_max_wind_ms,
      recRatio: windEnvelope.recommended_max_wind_ms / windEnvelope.marginal_max_wind_ms,
    };
  }
  const target = sim ? responseQuaternion(sim) : new THREE.Quaternion();
  const forceLen = fit.maxDim * 0.34;
  const fieldExtent = fit.maxDim * 0.62;

  return (
    <Canvas
      camera={{ position: [8.5, 6, 11], fov: 42, near: 0.1, far: 200 }}
      dpr={[1, 2]}
      gl={{ antialias: true }}
      style={{ width: "100%", height: "100%", display: "block" }}
    >
      <color attach="background" args={[tok("--bg")]} />

      <ambientLight intensity={0.95} />
      <hemisphereLight args={[tok("--scene-hemi-sky"), tok("--scene-hemi-ground"), 0.9]} />
      <directionalLight position={[8, 12, 6]} intensity={1.9} castShadow={false} />
      <directionalLight position={[-8, 6, -6]} intensity={0.85} color={tok("--scene-fill")} />
      <directionalLight position={[0, 4, 14]} intensity={0.8} />
      <pointLight position={[0, 7, 0]} intensity={0.45} />

      <group rotation={[-Math.PI / 2, 0, 0]} scale={fit.scale}>
        <group position={[-fit.center[0], -fit.center[1], -fit.center[2]]}>
          <WindResponse target={target} pivot={cg}>
            {uploadId !== null ? (
              <Suspense fallback={null}>
                <UploadedMesh id={uploadId} />
              </Suspense>
            ) : (
              <VehicleMesh geometry={geometry} />
            )}
          </WindResponse>
          {weightBalance && (
            <CGMarker position={weightBalance.cg_mm} radius={markerRadius} />
          )}
          {reference !== null && geometry.kind !== "drone" && (
            <ReferenceMarker x={reference} radius={markerRadius * 0.8} />
          )}
          {windOn && (
            <WindField
              flowDir={flowDir}
              center={fit.center}
              windSpeedMs={windSpeedMs ?? 0}
              marginalMs={marginalMs}
              recommendedMs={recommendedMs}
              extent={fieldExtent}
            />
          )}
          <DimensionLines extent={modelExtent(geometry, meshBbox, uploadId !== null)} maxDim={fit.maxDim} />
          {sim && (
            <ForceVectors
              vehicleType={sim.type}
              cg={cg}
              fromDir={sim.fromDir}
              flowDir={sim.flowDir}
              severity={sim.severity}
              baseLength={forceLen}
            />
          )}
        </group>
      </group>

      <Grid
        position={[0, -3.6, 0]}
        args={[24, 24]}
        cellSize={0.6}
        cellThickness={0.6}
        cellColor={tok("--scene-grid-cell")}
        sectionSize={3}
        sectionThickness={1}
        sectionColor={tok("--scene-grid-section")}
        fadeDistance={34}
        fadeStrength={1.2}
        infiniteGrid
      />
      <OrientationAxes size={1.4} position={[-4.4, -3.55, -4.4]} />

      <CameraRig view={view} nonce={viewNonce} />
      <OrbitControls
        makeDefault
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
