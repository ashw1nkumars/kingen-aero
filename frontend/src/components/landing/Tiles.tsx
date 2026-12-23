// Tiny live illustrations for the bento tiles. Each is cheap: inline SVG or the
// shared arc gauge / thinking orb.

import { useEffect, useState } from "react";

import { ArcGauge } from "../ArcGauge";
import { ThinkingOrb } from "../ThinkingOrb";
import { useCountTo } from "../../lib/useCountTo";

// A top-down plane outline with a CG marker and two dimension lines.
export function EditorArt() {
  return (
    <svg className="art art-editor" viewBox="0 0 360 170" role="img" aria-label="Top view of a plane with span and length dimension lines">
      <g className="art-grid">
        {Array.from({ length: 13 }, (_, i) => (
          <line key={`v${i}`} x1={i * 30} y1="0" x2={i * 30} y2="170" />
        ))}
        {Array.from({ length: 7 }, (_, i) => (
          <line key={`h${i}`} x1="0" y1={i * 30 - 5} x2="360" y2={i * 30 - 5} />
        ))}
      </g>
      <g className="art-body">
        <path d="M70 85 h200 l14 -4 v8 l-14 -4" />
        <path d="M150 85 l-18 -52 h36 l22 52 l-22 52 h-36 l18 -52" />
        <path d="M258 85 l-8 -24 h14 l4 24 l-4 24 h-14 l8 -24" />
      </g>
      <g className="art-dim">
        <line x1="70" y1="156" x2="284" y2="156" />
        <line x1="70" y1="151" x2="70" y2="161" />
        <line x1="284" y1="151" x2="284" y2="161" />
        <line x1="40" y1="33" x2="40" y2="137" />
        <line x1="35" y1="33" x2="45" y2="33" />
        <line x1="35" y1="137" x2="45" y2="137" />
        <text x="177" y="150" textAnchor="middle">950 mm</text>
        <text x="46" y="88" transform="rotate(-90 46 88)" textAnchor="middle">1200 mm</text>
      </g>
      <circle className="art-cg" cx="150" cy="85" r="4" />
    </svg>
  );
}

// An arc gauge that settles on a new static-margin value every couple of seconds.
export function GaugeArt() {
  const values = [9.8, 7.1, 11.4, 8.6];
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setI((n) => (n + 1) % values.length), 2400);
    return () => window.clearInterval(id);
  }, [values.length]);
  const v = useCountTo(values[i]) ?? values[i];
  return (
    <div className="art art-gauge">
      <ArcGauge fraction={Math.min(1, v / 16)} band={{ from: 0.31, to: 0.94 }} size={72} stroke={4} />
      <div className="readout-text">
        <span className="readout-value">
          {v.toFixed(1)}
          <span className="readout-unit">%</span>
        </span>
        <span className="readout-label">margin</span>
      </div>
    </div>
  );
}

export function WindArt() {
  return (
    <svg className="art art-wind" viewBox="0 0 96 96" role="img" aria-label="Wind compass">
      <circle cx="48" cy="48" r="38" className="wc-ring" />
      {[0, 90, 180, 270].map((t) => (
        <line key={t} x1="48" y1="10" x2="48" y2="16" className="wc-tick" transform={`rotate(${t} 48 48)`} />
      ))}
      <g className="wind-needle">
        <line x1="48" y1="12" x2="48" y2="38" className="wc-arrow" />
        <circle cx="48" cy="38" r="3" className="wc-head" />
      </g>
      <circle cx="48" cy="48" r="2" className="wc-center" />
    </svg>
  );
}

export function MaterialsArt() {
  const rows: [string, number, boolean][] = [
    ["LW-PLA", 91, true],
    ["PLA", 78, false],
    ["PETG", 70, false],
    ["ASA", 54, false],
  ];
  return (
    <ul className="art art-scores" aria-label="Example material scores">
      {rows.map(([n, s, a]) => (
        <li key={n} className={a ? "active" : undefined}>
          <span>{n}</span>
          <span className="art-bar">
            <span style={{ width: `${s}%` }} />
          </span>
          <span className="num">{s}</span>
        </li>
      ))}
    </ul>
  );
}

export function AdvisorArt() {
  return (
    <div className="art art-advisor">
      <span className="thinking">
        <ThinkingOrb size={20} />
        thinking
      </span>
      <p className="prose">
        CG sits <span className="num">9.8 %</span> ahead of the neutral point. Dropping infill on the tail saves{" "}
        <span className="num">60 g</span>.
      </p>
    </div>
  );
}

export function ExportArt() {
  return (
    <div className="art art-export">
      <span className="file-tag">.stl</span>
      <span className="file-tag">.3mf</span>
      <span className="art-note">watertight, millimetres, ready for your slicer</span>
    </div>
  );
}
