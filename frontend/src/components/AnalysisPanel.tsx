// Right rail: the analysis readout as hairline-separated collapsible modules.
// Order and defaults: advisor (closed), weight and balance (open), aerodynamics
// (open), wind envelope (closed), materials (closed), cost (closed), weaknesses
// (open when any). Each collapsed header still shows its key value. States:
// computing (skeleton rows that reserve the space), failed (retry) and ready.

import type { ReactNode } from "react";

import { MS_TO_KMH, stabilityName, stabilityScale, stabilityTone } from "../lib/instruments";
import type { AnalysisFull, MaterialScore, Metric } from "../schemas/types";
import { useDesignStore } from "../store/design";
import { AdvisorCard, ModelPicker } from "./AdvisorCard";
import { Module, setModuleGroupOpen } from "./Module";
import { StatusIcon } from "./StatusIcon";
import { WindPanel } from "./WindPanel";

function formatValue(v: number): string {
  if (!Number.isFinite(v)) return "-";
  if (Math.abs(v) >= 100) return v.toFixed(0);
  if (Math.abs(v) >= 10) return v.toFixed(1);
  return v.toFixed(2);
}

function KV({ k, v, unit }: { k: string; v: ReactNode; unit?: string }) {
  return (
    <div className="kv">
      <span className="kv-k">{k}</span>
      <span className="kv-v">
        {v}
        {unit && <span className="unit"> {unit}</span>}
      </span>
    </div>
  );
}

function WeightBalanceBody({ analysis }: { analysis: AnalysisFull }) {
  const wb = analysis.weight_balance;
  const st = wb.stability;
  const tone = stabilityTone(st);
  const scale = stabilityScale(st);
  return (
    <>
      <KV k="Total mass" v={wb.total_mass_g.toFixed(0)} unit="g" />
      <KV k="CG x / y / z" v={wb.cg_mm.map((v) => v.toFixed(0)).join(" / ")} unit="mm" />
      <KV k={stabilityName(st.metric)} v={st.value.toFixed(1)} />
      <KV k="Target" v={st.target} />
      <div className="band" aria-hidden="true">
        {scale.band && (
          <span className="band-zone" style={{ left: `${scale.band.from * 100}%`, width: `${(scale.band.to - scale.band.from) * 100}%` }} />
        )}
        <span className={`band-marker tone-${tone}`} style={{ left: `${scale.fraction * 100}%` }} />
      </div>
      {st.notes.length > 0 && (
        <ul className="plain">
          {st.notes.map((n, i) => (
            <li key={i}>{n}</li>
          ))}
        </ul>
      )}
    </>
  );
}

function AeroBody({ analysis }: { analysis: AnalysisFull }) {
  const aero = analysis.aerodynamics;
  return (
    <>
      {aero.summary && <p className="prose">{aero.summary}</p>}
      {aero.metrics.map((m: Metric) => (
        <div className="kv stacked" key={m.key} title={m.hint || undefined}>
          <span className="kv-k">
            {m.label}
            {m.hint && <span className="kv-hint">{m.hint}</span>}
          </span>
          <span className="kv-v">
            {m.good === true && <StatusIcon tone="stable" size={12} />}
            {m.good === false && <StatusIcon tone="marginal" size={12} />}
            {formatValue(m.value)}
            {m.unit && <span className="unit"> {m.unit}</span>}
          </span>
        </div>
      ))}
      {aero.warnings.length > 0 && (
        <ul className="flags">
          {aero.warnings.map((w, i) => (
            <li key={i}>
              <StatusIcon tone="marginal" size={14} />
              <span>{w}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function MaterialsBody({ analysis }: { analysis: AnalysisFull }) {
  const materials = useDesignStore((s) => s.materials);
  const materialName = useDesignStore((s) => s.materialName);
  const setMaterialName = useDesignStore((s) => s.setMaterialName);

  const rec = analysis.recommended_material;
  const chosen = materialName ?? rec?.name ?? null;
  const maxScore = analysis.materials.reduce((m, s) => Math.max(m, s.score), 0) || 100;

  return (
    <>
      <div className="nrow">
        <label className="srow-label" htmlFor="material-pick">
          Material
        </label>
        <select
          id="material-pick"
          className="select compact"
          value={materialName ?? ""}
          onChange={(e) => setMaterialName(e.target.value === "" ? null : e.target.value)}
        >
          <option value="">Auto (recommended)</option>
          {materials.map((m) => (
            <option key={m.id} value={m.name}>
              {m.name}
            </option>
          ))}
        </select>
      </div>

      {rec && (
        <>
          <KV k={materialName ? "Selected" : "Recommended"} v={rec.name} />
          <KV k="Density" v={rec.density_g_cm3.toFixed(2)} unit="g/cm3" />
          <KV k="Tensile" v={rec.tensile_mpa.toFixed(0)} unit="MPa" />
          <KV k="HDT" v={rec.hdt_c.toFixed(0)} unit="C" />
          <KV k="Cost" v={rec.cost_per_kg.toFixed(0)} unit="/kg" />
          {rec.notes && <p className="note">{rec.notes}</p>}
        </>
      )}

      {analysis.materials.length > 0 && (
        <>
          <p className="group-label">Scores</p>
          <ul className="scores">
            {analysis.materials.map((ms: MaterialScore) => {
              const active = ms.name === chosen;
              return (
                <li key={ms.name} className={active ? "active" : undefined}>
                  <div className="score-head">
                    <span>{ms.name}</span>
                    <span className="num">{ms.score.toFixed(0)}</span>
                  </div>
                  <div className="score-bar" aria-hidden="true">
                    <span style={{ width: `${Math.min(100, (ms.score / maxScore) * 100)}%` }} />
                  </div>
                  <p className="note">{ms.rationale}</p>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </>
  );
}

function CostBody({ analysis }: { analysis: AnalysisFull }) {
  const cost = analysis.cost;
  if (!cost) return null;
  return (
    <>
      <KV k="Printed mass" v={cost.printed_mass_g.toFixed(0)} unit="g" />
      <KV k="Filament cost" v={cost.filament_cost.toFixed(2)} unit={cost.currency} />
      <KV k="Print time" v={cost.print_time_h.toFixed(1)} unit="h" />
      {cost.note && <p className="note">{cost.note}</p>}
    </>
  );
}

function WeaknessesBody({ analysis }: { analysis: AnalysisFull }) {
  const weaknesses = analysis.weaknesses;
  return weaknesses.length > 0 ? (
    <ul className="flags">
      {weaknesses.map((w, i) => (
        <li key={i}>
          <StatusIcon tone="marginal" size={14} />
          <span>{w}</span>
        </li>
      ))}
    </ul>
  ) : (
    <p className="note">No structural or balance concerns flagged.</p>
  );
}

function Skeleton() {
  return (
    <div className="skeleton" role="status" aria-label="Computing analysis">
      <p className="skeleton-label">computing analysis</p>
      {[0, 1, 2, 3, 4].map((i) => (
        <div className="skeleton-module" key={i}>
          <span className="skeleton-bar w-40" />
          <span className="skeleton-bar w-16" />
        </div>
      ))}
    </div>
  );
}

export function AnalysisPanel() {
  const analysis = useDesignStore((s) => s.analysis);
  const status = useDesignStore((s) => s.status);
  const error = useDesignStore((s) => s.error);
  const materialName = useDesignStore((s) => s.materialName);
  const reanalyze = useDesignStore((s) => s.reanalyze);

  if (!analysis) {
    if (status === "error") {
      return (
        <div className="rail-state" role="alert">
          <StatusIcon tone="unstable" />
          <p className="state-title">Analysis failed</p>
          <p className="note">{error ?? "The analysis request did not complete."}</p>
          <button type="button" className="btn" onClick={reanalyze}>
            Retry
          </button>
        </div>
      );
    }
    return <Skeleton />;
  }

  const wb = analysis.weight_balance;
  const tone = stabilityTone(wb.stability);
  const aero = analysis.aerodynamics;
  const wind = analysis.wind;
  const cost = analysis.cost;
  const nWeak = analysis.weaknesses.length;
  const recName = materialName ?? analysis.recommended_material?.name ?? "auto";
  const aeroLead = aero.metrics[0];

  return (
    <div className="analysis">
      <div className="rail-toolbar">
        <span className="rail-toolbar-label">Analysis{status === "saving" ? " / saving" : ""}</span>
        <span className="rail-toolbar-actions">
          <button type="button" className="btn-text" onClick={() => setModuleGroupOpen("analysis", true)}>
            Expand
          </button>
          <button type="button" className="btn-text" onClick={() => setModuleGroupOpen("analysis", false)}>
            Collapse
          </button>
        </span>
      </div>

      <Module id="advisor" title="Advisor" headerExtra={<ModelPicker />}>
        <AdvisorCard />
      </Module>

      <Module
        id="weight"
        title="Weight and balance"
        defaultOpen
        summary={
          <>
            {wb.total_mass_g.toFixed(0)} g
            <StatusIcon tone={tone} size={14} />
          </>
        }
      >
        <WeightBalanceBody analysis={analysis} />
      </Module>

      <Module
        id="aero"
        title="Aerodynamics"
        defaultOpen
        summary={aeroLead ? `${aeroLead.label} ${formatValue(aeroLead.value)}${aeroLead.unit ? ` ${aeroLead.unit}` : ""}` : undefined}
      >
        <AeroBody analysis={analysis} />
      </Module>

      <Module id="wind" title="Wind envelope" summary={wind ? `${Math.round(wind.recommended_max_wind_ms * MS_TO_KMH)} km/h` : "n/a"}>
        <WindPanel wind={wind} />
      </Module>

      <Module id="materials" title="Materials" summary={recName}>
        <MaterialsBody analysis={analysis} />
      </Module>

      {cost && (
        <Module id="cost" title="Cost" summary={`${cost.filament_cost.toFixed(2)} ${cost.currency}`}>
          <CostBody analysis={analysis} />
        </Module>
      )}

      <Module
        id="weaknesses"
        title="Weaknesses"
        defaultOpen={nWeak > 0}
        summary={nWeak > 0 ? `${nWeak} flag${nWeak === 1 ? "" : "s"}` : "none"}
      >
        <WeaknessesBody analysis={analysis} />
      </Module>
    </div>
  );
}
