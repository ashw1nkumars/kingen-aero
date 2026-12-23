// Dimension lines for the viewport: thin lines with end ticks and a mono label,
// drawn beside the model in the design frame (x forward, y right, z up). One
// measures the length along x, the other the span across y. They sit outside
// the wind-response group so they never tilt with the model.

import { Html, Line } from "@react-three/drei";

import { tok } from "../tokens";

export interface Extent {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

function Dim({
  a,
  b,
  tick,
  label,
  caption,
  color,
  at = 0.5,
}: {
  a: [number, number, number];
  b: [number, number, number];
  tick: [number, number, number];
  label: string;
  caption: string;
  color: string;
  at?: number;
}) {
  const mid: [number, number, number] = [a[0] + (b[0] - a[0]) * at, a[1] + (b[1] - a[1]) * at, a[2] + (b[2] - a[2]) * at];
  const t = (p: [number, number, number], s: number): [number, number, number] => [
    p[0] + tick[0] * s,
    p[1] + tick[1] * s,
    p[2] + tick[2] * s,
  ];
  return (
    <group>
      <Line points={[a, b]} color={color} lineWidth={1} transparent opacity={0.7} />
      <Line points={[t(a, -1), t(a, 1)]} color={color} lineWidth={1} transparent opacity={0.7} />
      <Line points={[t(b, -1), t(b, 1)]} color={color} lineWidth={1} transparent opacity={0.7} />
      <Html position={mid} center className="dim-label" zIndexRange={[8, 0]}>
        <span className="dim-key">{caption}</span> {label}
      </Html>
    </group>
  );
}

export function DimensionLines({ extent, maxDim }: { extent: Extent; maxDim: number }) {
  const color = tok("--accent");
  const off = maxDim * 0.1;
  const tick = maxDim * 0.022;
  const length = Math.round(extent.xMax - extent.xMin);
  const span = Math.round(extent.yMax - extent.yMin);
  return (
    <group>
      {/* length: along x, beside the right wing tip */}
      <Dim
        a={[extent.xMin, extent.yMax + off, 0]}
        b={[extent.xMax, extent.yMax + off, 0]}
        tick={[0, tick, 0]}
        label={`${length} mm`}
        caption="length"
        color={color}
      />
      {/* span: along y, ahead of the nose */}
      <Dim
        a={[extent.xMin - off, extent.yMin, 0]}
        b={[extent.xMin - off, extent.yMax, 0]}
        tick={[tick, 0, 0]}
        label={`${span} mm`}
        caption="span"
        at={0.85}
        color={color}
      />
    </group>
  );
}
