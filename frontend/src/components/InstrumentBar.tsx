// Top instrument bar: brand, four arc-gauge readouts (mass, CG, margin, max
// wind), the stability status chip and the API status.

import { Link } from "react-router-dom";

import { useCountTo } from "../lib/useCountTo";
import {
  MS_TO_KMH,
  cgFraction,
  massFraction,
  stabilityLabel,
  stabilityScale,
  stabilityTone,
  stabilityUnit,
  stationRange,
  windFraction,
} from "../lib/instruments";
import type { Tone } from "../lib/instruments";
import { useDesignStore } from "../store/design";
import { ArcGauge } from "./ArcGauge";
import { StatusIcon } from "./StatusIcon";

export type ApiState =
  | { kind: "pending" }
  | { kind: "ok"; version: string }
  | { kind: "error"; message: string };

interface ReadoutProps {
  label: string;
  value: number | null;
  decimals?: number;
  unit: string;
  fraction: number;
  tone?: Tone;
  band?: { from: number; to: number } | null;
  sweeping: boolean;
}

function Readout({ label, value, decimals = 0, unit, fraction, tone = "stable", band = null, sweeping }: ReadoutProps) {
  const shown = useCountTo(value);
  const shownFrac = useCountTo(value === null ? null : fraction);
  const text = shown === null ? "--" : shown.toFixed(decimals);
  const exact = value === null ? "no data" : `${value.toFixed(decimals)} ${unit}`.trim();
  return (
    <div
      className="readout"
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(fraction * 100)}
      aria-valuetext={exact}
      data-value={value === null ? "" : value.toFixed(decimals)}
    >
      <ArcGauge fraction={shownFrac ?? 0} tone={tone} band={band} sweeping={sweeping} />
      <div className="readout-text">
        <span className="readout-value">
          {text}
          {unit && <span className="readout-unit">{unit}</span>}
        </span>
        <span className="readout-label">{label}</span>
      </div>
    </div>
  );
}

function ApiPill({ state }: { state: ApiState }) {
  const tone = state.kind === "ok" ? "ok" : state.kind === "error" ? "err" : "wait";
  const text =
    state.kind === "ok" ? `api v${state.version}` : state.kind === "error" ? "api unreachable" : "api connecting";
  return (
    <span className={`api-pill api-${tone}`} role="status">
      <svg width="8" height="8" viewBox="0 0 8 8" aria-hidden="true">
        {tone === "ok" && <circle cx="4" cy="4" r="3" fill="currentColor" />}
        {tone === "wait" && <circle cx="4" cy="4" r="2.5" fill="none" stroke="currentColor" strokeWidth="1.5" />}
        {tone === "err" && <rect x="1" y="1" width="6" height="6" fill="currentColor" />}
      </svg>
      {text}
    </span>
  );
}

export function InstrumentBar({ api }: { api: ApiState }) {
  const analysis = useDesignStore((s) => s.analysis);
  const analyzing = useDesignStore((s) => s.analyzing);
  const params = useDesignStore((s) => s.params);
  const vehicleType = useDesignStore((s) => s.vehicleType);

  const wb = analysis?.weight_balance ?? null;
  const st = wb?.stability ?? null;
  const tone = st ? stabilityTone(st) : "stable";
  const scale = st ? stabilityScale(st) : null;
  const range = params ? stationRange(params.geometry, params.mesh?.bbox_mm ?? null) : ([0, 1] as [number, number]);
  const wind = analysis?.wind ?? null;
  const sweeping = analyzing;

  return (
    <header className="ibar">
      <Link to="/" className="ibar-brand" aria-label="Kingen Aero home">
        <img className="mark" src="/favicon.svg" alt="" />
        <span className="ibar-name">Kingen Aero</span>
      </Link>

      <div className="ibar-readouts">
        <Readout
          label="mass"
          unit="g"
          value={wb ? wb.total_mass_g : null}
          fraction={wb && vehicleType ? massFraction(wb.total_mass_g, vehicleType) : 0}
          sweeping={sweeping}
        />
        <Readout
          label="cg"
          unit="mm"
          value={wb ? wb.cg_mm[0] : null}
          fraction={wb ? cgFraction(wb.cg_mm[0], range) : 0}
          sweeping={sweeping}
        />
        <Readout
          label={st ? stabilityLabel(st.metric) : "margin"}
          unit={st ? stabilityUnit(st.metric) : ""}
          decimals={1}
          value={st ? st.value : null}
          fraction={scale ? scale.fraction : 0}
          band={scale?.band ?? null}
          tone={tone}
          sweeping={sweeping}
        />
        <Readout
          label="max wind"
          unit="km/h"
          value={wind ? wind.recommended_max_wind_ms * MS_TO_KMH : null}
          fraction={windFraction(wind)}
          sweeping={sweeping}
        />
      </div>

      <div className="ibar-end">
        {st ? (
          <span className={`status-chip tone-${tone}`} role="status">
            <StatusIcon tone={tone} />
            {st.label.toUpperCase()}
          </span>
        ) : (
          <span className="status-chip tone-idle" role="status">
            {analyzing ? "ANALYZING" : "NO DATA"}
          </span>
        )}
        <ApiPill state={api} />
      </div>
    </header>
  );
}
