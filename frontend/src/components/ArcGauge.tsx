// 270 degree arc gauge: a faint track, an optional good-band segment and an
// accent fill up to `fraction`. While `sweeping` a short bright segment travels
// along the track to show work in progress.

import type { Tone } from "../lib/instruments";

const ARC = 75; // share of the circle used by the 270 degree sweep (pathLength 100)

export function ArcGauge({
  fraction,
  tone = "stable",
  band = null,
  sweeping = false,
  size = 44,
  stroke = 3,
}: {
  fraction: number;
  tone?: Tone;
  band?: { from: number; to: number } | null;
  sweeping?: boolean;
  size?: number;
  stroke?: number;
}) {
  const c = size / 2;
  const r = (size - stroke) / 2 - 0.5;
  const f = Math.max(0, Math.min(1, fraction));
  const common = {
    cx: c,
    cy: c,
    r,
    fill: "none",
    strokeWidth: stroke,
    pathLength: 100,
    transform: `rotate(135 ${c} ${c})`,
  } as const;
  return (
    <svg
      className={`arc tone-${tone}${sweeping ? " sweeping" : ""}`}
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      aria-hidden="true"
    >
      <circle {...common} className="arc-track" strokeDasharray={`${ARC} 100`} strokeLinecap="round" />
      {band && (
        <circle
          {...common}
          className="arc-band"
          strokeDasharray={`${Math.max(0, band.to - band.from) * ARC} 100`}
          strokeDashoffset={-band.from * ARC}
        />
      )}
      {f > 0.002 && (
        <circle {...common} className="arc-fill" strokeDasharray={`${f * ARC} 100`} strokeLinecap="round" />
      )}
      {sweeping && (
        <circle {...common} className="arc-sweep" strokeDasharray="12 100" strokeLinecap="round" />
      )}
    </svg>
  );
}
