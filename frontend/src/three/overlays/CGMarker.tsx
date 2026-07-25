// Overlay markers plotted in the same design frame as the vehicle meshes, so
// their positions come straight from the analysis payload (cg_mm / reference_mm).

const CG_COLOR = "#38bdf8";
const REF_COLOR = "#fbbf24";

export function CGMarker({
  position,
  radius,
}: {
  position: [number, number, number];
  radius: number;
}) {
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

// Subtle forward/right/up cue rendered in world space near the grid corner.
export function OrientationAxes({
  size,
  position,
}: {
  size: number;
  position: [number, number, number];
}) {
  return <axesHelper args={[size]} position={position} />;
}
