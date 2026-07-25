// M3 wind envelope readout plus the live wind "simulation" controls.
//
// Numeric side (Phase 1): renders analysis.wind - a summary, two headline
// gauges (recommended / marginal), the limits table, the qualitative
// conditions list, and any notes.
//
// Interactive side (Phase 2 driver): a wind SPEED slider and a compass
// DIRECTION control. Both feed the store (windSpeedMs / windDirDeg), which the
// 3D scene reads to tilt the model and draw the wind field. The verdict badge
// compares the chosen speed to the envelope thresholds entirely client-side.

import type { WindEnvelope } from "../schemas/types";
import { useDesignStore } from "../store/design";

const MS_TO_KMH = 3.6;

type Tone = "ok" | "warn" | "bad";

interface Verdict {
  tone: Tone;
  label: string;
  detail: string;
}

// Classify the chosen wind against the recommended / marginal thresholds.
function classify(speedMs: number, env: WindEnvelope): Verdict {
  if (speedMs <= env.recommended_max_wind_ms) {
    return {
      tone: "ok",
      label: "Stable",
      detail: "Well inside the recommended envelope for this design.",
    };
  }
  if (speedMs <= env.marginal_max_wind_ms) {
    return {
      tone: "warn",
      label: "Marginal",
      detail: "Past the comfortable limit but still controllable - fly with care.",
    };
  }
  return {
    tone: "bad",
    label: "Unsafe",
    detail: "Beyond the controllable limit; expect loss of control.",
  };
}

function conditionTone(verdict: string): Tone {
  if (verdict === "ok") return "ok";
  if (verdict === "risk") return "bad";
  return "warn";
}

function kmh(ms: number): string {
  return `${Math.round(ms * MS_TO_KMH)}`;
}

function ms(v: number): string {
  return v.toFixed(1);
}

// Point on a compass circle, bearing measured clockwise from the top (nose).
function rimPoint(cx: number, cy: number, r: number, deg: number): [number, number] {
  const a = (deg * Math.PI) / 180;
  return [cx + r * Math.sin(a), cy - r * Math.cos(a)];
}

function HeadlineGauge({
  label,
  valueMs,
  tone,
}: {
  label: string;
  valueMs: number;
  tone: Tone;
}) {
  return (
    <div className={`wind-gauge tone-${tone}`}>
      <span className="wind-gauge-label">{label}</span>
      <span className="wind-gauge-value">
        {kmh(valueMs)}
        <span className="wind-gauge-unit">km/h</span>
      </span>
      <span className="wind-gauge-sub">{ms(valueMs)} m/s</span>
    </div>
  );
}

function Compass({ dirDeg }: { dirDeg: number }) {
  const size = 116;
  const c = size / 2;
  const r = c - 12;
  // Wind blows FROM `dirDeg`: tail sits on the rim, head points at the centre.
  const [tx, ty] = rimPoint(c, c, r, dirDeg);
  const [hx, hy] = rimPoint(c, c, r * 0.24, dirDeg);
  const ticks = [0, 90, 180, 270];
  return (
    <svg
      className="wind-compass"
      viewBox={`0 0 ${size} ${size}`}
      width={size}
      height={size}
      aria-hidden="true"
    >
      <circle cx={c} cy={c} r={r} className="wc-ring" />
      {ticks.map((t) => {
        const [x1, y1] = rimPoint(c, c, r, t);
        const [x2, y2] = rimPoint(c, c, r - 6, t);
        return <line key={t} x1={x1} y1={y1} x2={x2} y2={y2} className="wc-tick" />;
      })}
      {/* Nose reference: a triangle at the top marks the vehicle's forward axis. */}
      <polygon points={`${c - 5},14 ${c + 5},14 ${c},5`} className="wc-nose" />
      <line x1={tx} y1={ty} x2={hx} y2={hy} className="wc-arrow" />
      <circle cx={hx} cy={hy} r={4} className="wc-arrow-head" />
      <circle cx={c} cy={c} r={2.4} className="wc-center" />
    </svg>
  );
}

export function WindPanel({ wind }: { wind: WindEnvelope | null }) {
  const windSpeedMs = useDesignStore((s) => s.windSpeedMs);
  const windDirDeg = useDesignStore((s) => s.windDirDeg);
  const setWindSpeedMs = useDesignStore((s) => s.setWindSpeedMs);
  const setWindDirDeg = useDesignStore((s) => s.setWindDirDeg);

  if (!wind) {
    return (
      <div className="analysis-section">
        <span className="section-label">Wind envelope</span>
        <p className="muted-text">Add mass to the design to see wind limits.</p>
      </div>
    );
  }

  const verdict = classify(windSpeedMs, wind);
  const sliderMaxMs = Math.max(wind.marginal_max_wind_ms * 1.5, 1);
  const sliderMaxKmh = Math.ceil(sliderMaxMs * MS_TO_KMH);
  const speedKmh = Math.round(windSpeedMs * MS_TO_KMH);

  const presets: { label: string; deg: number }[] = [
    { label: "Head", deg: 0 },
    { label: "Cross", deg: 90 },
    { label: "Tail", deg: 180 },
  ];

  return (
    <div className="analysis-section">
      <span className="section-label">Wind envelope</span>
      {wind.summary && <p className="section-summary">{wind.summary}</p>}

      <div className="wind-gauges">
        <HeadlineGauge
          label="Recommended max wind"
          valueMs={wind.recommended_max_wind_ms}
          tone="ok"
        />
        <HeadlineGauge
          label="Max controllable / launch"
          valueMs={wind.marginal_max_wind_ms}
          tone="warn"
        />
      </div>

      {/* Live simulation: pick a wind and read the verdict against the envelope. */}
      <div className="wind-sim">
        <div className="wind-sim-head">
          <span className="mini-label">Live wind</span>
          <span className={`status-pill tone-${verdict.tone}`}>{verdict.label}</span>
        </div>

        <div className="wind-sim-grid">
          <div className="wind-speed">
            <div className="field-label">
              <span>Wind speed</span>
              <span className="field-unit">
                {speedKmh} km/h - {ms(windSpeedMs)} m/s
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={sliderMaxKmh}
              step={1}
              value={Math.min(speedKmh, sliderMaxKmh)}
              onChange={(e) => setWindSpeedMs(Number(e.target.value) / MS_TO_KMH)}
              aria-label="Wind speed in km/h"
            />
            <div className="wind-scale">
              <span className="tone-ok">stable</span>
              <span className="tone-warn">marginal</span>
              <span className="tone-bad">unsafe</span>
            </div>
          </div>

          <div className="wind-dir">
            <Compass dirDeg={windDirDeg} />
            <div className="wind-dir-controls">
              <span className="field-unit">from {Math.round(windDirDeg)} deg</span>
              <input
                type="range"
                min={0}
                max={360}
                step={5}
                value={windDirDeg}
                onChange={(e) => setWindDirDeg(Number(e.target.value))}
                aria-label="Wind direction in degrees"
              />
              <div className="wind-presets">
                {presets.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    className={`chip${windDirDeg === p.deg ? " active" : ""}`}
                    onClick={() => setWindDirDeg(p.deg)}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <p className={`wind-verdict-detail tone-${verdict.tone}`}>{verdict.detail}</p>
      </div>

      {wind.limits.length > 0 && (
        <table className="metric-table">
          <tbody>
            {wind.limits.map((l) => (
              <tr key={l.label} title={l.hint || undefined}>
                <th scope="row">
                  <span className="mt-label">{l.label}</span>
                  {l.hint && <span className="mt-hint">{l.hint}</span>}
                </th>
                <td className="mt-value">
                  {kmh(l.value_ms)}
                  <span className="mt-unit">km/h</span>
                  <span className="mt-sub">{ms(l.value_ms)} m/s</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {wind.conditions.length > 0 && (
        <ul className="wind-conditions">
          {wind.conditions.map((cond, i) => {
            const tone = conditionTone(cond.verdict);
            return (
              <li key={i}>
                <span className={`dot ${tone}`} />
                <span className="wind-cond-text">{cond.situation}</span>
              </li>
            );
          })}
        </ul>
      )}

      {wind.notes.length > 0 && (
        <div className="callout warn">
          <ul>
            {wind.notes.map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
