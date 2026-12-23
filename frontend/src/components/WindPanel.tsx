// Wind envelope readout plus the live wind controls.
//
// Numeric side: the envelope summary, two arc gauges (recommended / marginal),
// the limits list, the qualitative conditions and any notes.
//
// Interactive side: a wind speed slider and a compass direction control. Both
// feed the store (windSpeedMs / windDirDeg), which the 3D scene reads to tilt
// the model and draw the wind field. The verdict compares the chosen speed with
// the envelope thresholds entirely client-side.

import { MS_TO_KMH } from "../lib/instruments";
import type { Tone } from "../lib/instruments";
import type { WindEnvelope } from "../schemas/types";
import { useDesignStore } from "../store/design";
import { ArcGauge } from "./ArcGauge";
import { SliderRow } from "./Controls";
import { StatusIcon } from "./StatusIcon";

interface Verdict {
  tone: Tone;
  label: string;
  detail: string;
}

// Classify the chosen wind against the recommended / marginal thresholds.
export function classify(speedMs: number, env: WindEnvelope): Verdict {
  if (speedMs <= env.recommended_max_wind_ms) {
    return { tone: "stable", label: "Stable", detail: "Well inside the recommended envelope for this design." };
  }
  if (speedMs <= env.marginal_max_wind_ms) {
    return {
      tone: "marginal",
      label: "Marginal",
      detail: "Past the comfortable limit but still controllable. Fly with care.",
    };
  }
  return { tone: "unstable", label: "Unsafe", detail: "Beyond the controllable limit; expect loss of control." };
}

function conditionTone(verdict: string): Tone {
  if (verdict === "ok") return "stable";
  if (verdict === "risk") return "unstable";
  return "marginal";
}

const kmh = (ms: number) => `${Math.round(ms * MS_TO_KMH)}`;
const ms1 = (v: number) => v.toFixed(1);

// Point on a compass circle, bearing measured clockwise from the top (nose).
function rimPoint(cx: number, cy: number, r: number, deg: number): [number, number] {
  const a = (deg * Math.PI) / 180;
  return [cx + r * Math.sin(a), cy - r * Math.cos(a)];
}

function Compass({ dirDeg }: { dirDeg: number }) {
  const size = 96;
  const c = size / 2;
  const r = c - 10;
  // Wind blows FROM `dirDeg`: tail sits on the rim, head points at the centre.
  const [tx, ty] = rimPoint(c, c, r, dirDeg);
  const [hx, hy] = rimPoint(c, c, r * 0.22, dirDeg);
  return (
    <svg className="compass" viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden="true">
      <circle cx={c} cy={c} r={r} className="wc-ring" />
      {[0, 90, 180, 270].map((t) => {
        const [x1, y1] = rimPoint(c, c, r, t);
        const [x2, y2] = rimPoint(c, c, r - 5, t);
        return <line key={t} x1={x1} y1={y1} x2={x2} y2={y2} className="wc-tick" />;
      })}
      <path d={`M${c - 4} 12 L${c + 4} 12 L${c} 5 Z`} className="wc-nose" />
      <line x1={tx} y1={ty} x2={hx} y2={hy} className="wc-arrow" />
      <circle cx={hx} cy={hy} r={3} className="wc-head" />
      <circle cx={c} cy={c} r={1.75} className="wc-center" />
    </svg>
  );
}

export function WindPanel({ wind }: { wind: WindEnvelope | null }) {
  const windSpeedMs = useDesignStore((s) => s.windSpeedMs);
  const windDirDeg = useDesignStore((s) => s.windDirDeg);
  const setWindSpeedMs = useDesignStore((s) => s.setWindSpeedMs);
  const setWindDirDeg = useDesignStore((s) => s.setWindDirDeg);

  if (!wind) {
    return <p className="note">Add mass to the design to see wind limits.</p>;
  }

  const verdict = classify(windSpeedMs, wind);
  const sliderMaxMs = Math.max(wind.marginal_max_wind_ms * 1.5, 1);
  const sliderMaxKmh = Math.ceil(sliderMaxMs * MS_TO_KMH);
  const speedKmh = Math.round(windSpeedMs * MS_TO_KMH);

  const presets = [
    { label: "Head", deg: 0 },
    { label: "Cross", deg: 90 },
    { label: "Tail", deg: 180 },
  ];

  return (
    <>
      {wind.summary && <p className="prose">{wind.summary}</p>}

      <div className="wind-gauges">
        <div className="wind-gauge">
          <ArcGauge fraction={wind.recommended_max_wind_ms / sliderMaxMs} tone="stable" />
          <div className="readout-text">
            <span className="readout-value">
              {kmh(wind.recommended_max_wind_ms)}
              <span className="readout-unit">km/h</span>
            </span>
            <span className="readout-label">recommended</span>
          </div>
        </div>
        <div className="wind-gauge">
          <ArcGauge fraction={wind.marginal_max_wind_ms / sliderMaxMs} tone="marginal" />
          <div className="readout-text">
            <span className="readout-value">
              {kmh(wind.marginal_max_wind_ms)}
              <span className="readout-unit">km/h</span>
            </span>
            <span className="readout-label">marginal</span>
          </div>
        </div>
      </div>

      <div className="wind-live">
        <div className="wind-live-head">
          <span className="group-label flush">Live wind</span>
          <span className={`status-chip small tone-${verdict.tone}`} role="status">
            <StatusIcon tone={verdict.tone} size={14} />
            {verdict.label.toUpperCase()}
          </span>
        </div>
        <SliderRow
          label="Speed"
          unit="km/h"
          min={0}
          max={sliderMaxKmh}
          step={1}
          value={speedKmh}
          onChange={(v) => setWindSpeedMs(v / MS_TO_KMH)}
        />
        <div className="wind-dir">
          <Compass dirDeg={windDirDeg} />
          <div className="wind-dir-controls">
            <SliderRow label="From" unit="deg" min={0} max={360} step={5} value={Math.round(windDirDeg)} onChange={setWindDirDeg} />
            <div className="seg" role="group" aria-label="Wind direction presets">
              {presets.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  className={`seg-btn${windDirDeg === p.deg ? " active" : ""}`}
                  aria-pressed={windDirDeg === p.deg}
                  onClick={() => setWindDirDeg(p.deg)}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        </div>
        <p className="note">{ms1(windSpeedMs)} m/s. {verdict.detail}</p>
      </div>

      {wind.limits.length > 0 && (
        <>
          <p className="group-label">Limits</p>
          {wind.limits.map((l) => (
            <div className="kv stacked" key={l.label} title={l.hint || undefined}>
              <span className="kv-k">
                {l.label}
                {l.hint && <span className="kv-hint">{l.hint}</span>}
              </span>
              <span className="kv-v">
                {kmh(l.value_ms)}
                <span className="unit"> km/h</span>
              </span>
            </div>
          ))}
        </>
      )}

      {wind.conditions.length > 0 && (
        <>
          <p className="group-label">Conditions</p>
          <ul className="flags">
            {wind.conditions.map((cond, i) => {
              const tone = conditionTone(cond.verdict);
              return (
                <li key={i}>
                  <StatusIcon tone={tone} size={14} />
                  <span>{cond.situation}</span>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {wind.notes.length > 0 && (
        <ul className="plain">
          {wind.notes.map((n, i) => (
            <li key={i}>{n}</li>
          ))}
        </ul>
      )}
    </>
  );
}
