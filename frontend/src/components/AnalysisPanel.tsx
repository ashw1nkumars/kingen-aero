// Full analysis readout (M2), reorganised into collapsible modules so the rail
// stays compact: the user sees a scannable overview (each collapsed module
// header still shows its key value) and expands only what they want. Order and
// defaults: advisor (closed), weight and balance (open), aerodynamics (open),
// wind envelope (closed), materials and print (closed, combined), cost
// (closed), weaknesses (open when any). A top toolbar expands / collapses all
// analysis modules at once. STL / 3MF export stays a always-visible footer.

import type { ReactNode } from "react";

import { api } from "../api/client";
import type {
  AnalysisFull,
  MaterialOut,
  MaterialScore,
  Metric,
  Stability,
} from "../schemas/types";
import { useDesignStore } from "../store/design";
import { AdvisorCard } from "./AdvisorCard";
import { Module, setModuleGroupOpen } from "./Module";
import type { ModuleTone } from "./Module";
import { WindPanel } from "./WindPanel";

type Tone = "ok" | "warn" | "bad";

const MS_TO_KMH = 3.6;

function statusTone(st: Stability): Tone {
  if (st.ok) return "ok";
  if (st.label.toLowerCase().includes("marginal")) return "warn";
  return "bad";
}

// Pull up to two numbers out of the target string to form a good band.
function parseBand(target: string): { lo: number; hi: number } | null {
  const matches = target.match(/-?\d+(?:\.\d+)?/g);
  if (!matches || matches.length < 2) return null;
  const a = Number(matches[0]);
  const b = Number(matches[1]);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return { lo: Math.min(a, b), hi: Math.max(a, b) };
}

function Gauge({ st, tone }: { st: Stability; tone: Tone }) {
  const band = parseBand(st.target);
  let lo: number;
  let hi: number;
  let bandLeft: number | null = null;
  let bandWidth: number | null = null;

  if (band) {
    const pad = Math.max((band.hi - band.lo) * 0.75, Math.abs(band.hi) * 0.2, 1);
    lo = Math.min(band.lo - pad, st.value);
    hi = Math.max(band.hi + pad, st.value);
    bandLeft = ((band.lo - lo) / (hi - lo)) * 100;
    bandWidth = ((band.hi - band.lo) / (hi - lo)) * 100;
  } else {
    const span = Math.max(Math.abs(st.value) * 1.5, 1);
    lo = Math.min(0, st.value - span * 0.2);
    hi = Math.max(st.value + span * 0.2, span);
  }

  const pos = hi > lo ? ((st.value - lo) / (hi - lo)) * 100 : 50;
  const clamped = Math.max(0, Math.min(100, pos));

  return (
    <div className="gauge" aria-hidden="true">
      {bandLeft !== null && bandWidth !== null && (
        <span
          className="gauge-zone"
          style={{ left: `${bandLeft}%`, width: `${bandWidth}%` }}
        />
      )}
      <span className={`gauge-marker tone-${tone}`} style={{ left: `${clamped}%` }} />
    </div>
  );
}

function formatValue(v: number): string {
  if (!Number.isFinite(v)) return "-";
  if (Math.abs(v) >= 100) return v.toFixed(0);
  if (Math.abs(v) >= 10) return v.toFixed(1);
  return v.toFixed(2);
}

function metricTone(good: boolean | null): string {
  if (good === true) return "metric-good";
  if (good === false) return "metric-warn";
  return "";
}

function WeightBalanceBody({ analysis }: { analysis: AnalysisFull }) {
  const wb = analysis.weight_balance;
  const st = wb.stability;
  const tone = statusTone(st);
  return (
    <>
      <div className="metric-grid">
        <div className="metric">
          <span className="metric-label">Total mass</span>
          <span className="metric-value">
            {wb.total_mass_g.toFixed(0)}
            <span className="metric-unit">g</span>
          </span>
        </div>
        <div className="metric">
          <span className="metric-label">CG (mm)</span>
          <span className="metric-value cg">
            {wb.cg_mm.map((v) => v.toFixed(0)).join(", ")}
          </span>
        </div>
      </div>

      <div className="stability">
        <div className="stability-head">
          <span className="stability-metric">{st.metric}</span>
          <span className={`status-pill tone-${tone}`}>{st.label}</span>
        </div>
        <div className="stability-value">
          <span className="big">{st.value.toFixed(1)}</span>
          <span className="target">target {st.target}</span>
        </div>
        <Gauge st={st} tone={tone} />
        {st.notes.length > 0 && (
          <ul className="notes">
            {st.notes.map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

function AeroBody({ analysis }: { analysis: AnalysisFull }) {
  const aero = analysis.aerodynamics;
  return (
    <>
      {aero.summary && <p className="section-summary">{aero.summary}</p>}
      {aero.metrics.length > 0 && (
        <table className="metric-table">
          <tbody>
            {aero.metrics.map((m: Metric) => (
              <tr key={m.key} title={m.hint || undefined}>
                <th scope="row">
                  <span className="mt-label">{m.label}</span>
                  {m.hint && <span className="mt-hint">{m.hint}</span>}
                </th>
                <td className={`mt-value ${metricTone(m.good)}`}>
                  {formatValue(m.value)}
                  {m.unit && <span className="mt-unit">{m.unit}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {aero.warnings.length > 0 && (
        <div className="callout warn">
          <ul>
            {aero.warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

function MaterialsPrintBody({ analysis }: { analysis: AnalysisFull }) {
  const materials = useDesignStore((s) => s.materials);
  const materialName = useDesignStore((s) => s.materialName);
  const setMaterialName = useDesignStore((s) => s.setMaterialName);

  const recommended: MaterialOut | null = analysis.recommended_material;
  // The row to highlight: an explicit override, otherwise the recommendation.
  const chosen = materialName ?? recommended?.name ?? null;
  const maxScore =
    analysis.materials.reduce((m, s) => Math.max(m, s.score), 0) || 100;

  const ps = analysis.print_settings;
  const printRows: { label: string; value: string }[] = ps
    ? [
        { label: "Material", value: ps.material },
        { label: "Layer height", value: `${ps.layer_height_mm.toFixed(2)} mm` },
        { label: "Infill", value: `${ps.infill_pct}%` },
        { label: "Walls", value: `${ps.walls}` },
        { label: "Nozzle / bed", value: `${ps.nozzle_c} / ${ps.bed_c} C` },
        { label: "Supports", value: ps.supports ? "yes" : "no" },
        { label: "Orientation", value: ps.orientation_hint },
      ]
    : [];

  return (
    <>
      <label className="field">
        <span className="field-label">Material</span>
        <select
          className="select-input"
          value={materialName ?? ""}
          onChange={(e) =>
            setMaterialName(e.target.value === "" ? null : e.target.value)
          }
        >
          <option value="">Auto (recommended)</option>
          {materials.map((m) => (
            <option key={m.id} value={m.name}>
              {m.name}
            </option>
          ))}
        </select>
      </label>

      {recommended && (
        <div className="rec-material">
          <div className="rec-head">
            <span className="rec-name">{recommended.name}</span>
            <span className="rec-tag">
              {materialName ? "selected" : "recommended"}
            </span>
          </div>
          <div className="rec-stats">
            <span>{recommended.density_g_cm3.toFixed(2)} g/cm3</span>
            <span>{recommended.tensile_mpa.toFixed(0)} MPa</span>
            <span>{recommended.hdt_c.toFixed(0)} C HDT</span>
            <span>{recommended.cost_per_kg.toFixed(0)}/kg</span>
            <span>{recommended.printability}</span>
          </div>
          {recommended.notes && <p className="rec-notes">{recommended.notes}</p>}
        </div>
      )}

      {analysis.materials.length > 0 && (
        <ul className="score-list">
          {analysis.materials.map((ms: MaterialScore) => {
            const active = ms.name === chosen;
            return (
              <li key={ms.name} className={`score-row${active ? " active" : ""}`}>
                <div className="score-head">
                  <span className="score-name">{ms.name}</span>
                  <span className="score-num">{ms.score.toFixed(0)}</span>
                </div>
                <div className="score-bar">
                  <span
                    className={active ? "active" : undefined}
                    style={{ width: `${Math.min(100, (ms.score / maxScore) * 100)}%` }}
                  />
                </div>
                <p className="score-rationale">{ms.rationale}</p>
              </li>
            );
          })}
        </ul>
      )}

      {ps && (
        <div className="materials-print">
          <span className="section-label">Print settings</span>
          <div className="kv-card">
            {printRows.map((r) => (
              <div className="kv-row" key={r.label}>
                <span className="kv-label">{r.label}</span>
                <span className="kv-value">{r.value}</span>
              </div>
            ))}
          </div>
          {ps.rationale && <p className="rec-notes">{ps.rationale}</p>}
        </div>
      )}
    </>
  );
}

function CostBody({ analysis }: { analysis: AnalysisFull }) {
  const cost = analysis.cost;
  if (!cost) return null;
  return (
    <>
      <div className="kv-card">
        <div className="kv-row">
          <span className="kv-label">Printed mass</span>
          <span className="kv-value">{cost.printed_mass_g.toFixed(0)} g</span>
        </div>
        <div className="kv-row">
          <span className="kv-label">Filament cost</span>
          <span className="kv-value">
            {cost.filament_cost.toFixed(2)} {cost.currency}
          </span>
        </div>
        <div className="kv-row">
          <span className="kv-label">Print time</span>
          <span className="kv-value">{cost.print_time_h.toFixed(1)} h</span>
        </div>
      </div>
      {cost.note && <p className="rec-notes">{cost.note}</p>}
    </>
  );
}

function WeaknessesBody({ analysis }: { analysis: AnalysisFull }) {
  const weaknesses = analysis.weaknesses;
  return weaknesses.length > 0 ? (
    <div className="callout warn">
      <ul>
        {weaknesses.map((w, i) => (
          <li key={i}>{w}</li>
        ))}
      </ul>
    </div>
  ) : (
    <p className="muted-text">No structural or balance concerns flagged.</p>
  );
}

function ExportLinks({ id }: { id: number | null }) {
  if (id === null) {
    return (
      <div className="export-row">
        <span className="btn disabled">Export STL</span>
        <span className="btn disabled">Export 3MF</span>
      </div>
    );
  }
  return (
    <div className="export-row">
      <a className="btn" href={api.exportUrl(id, "stl")} download>
        Export STL
      </a>
      <a className="btn" href={api.exportUrl(id, "3mf")} download>
        Export 3MF
      </a>
    </div>
  );
}

export function AnalysisPanel() {
  const analysis = useDesignStore((s) => s.analysis);
  const currentId = useDesignStore((s) => s.currentId);
  const status = useDesignStore((s) => s.status);
  const materialName = useDesignStore((s) => s.materialName);
  const providers = useDesignStore((s) => s.providers);
  const selectedProvider = useDesignStore((s) => s.selectedProvider);

  // Header summaries: each collapsed module still shows its key value so the
  // panel is scannable without expanding.
  let advisorSummary: ReactNode;
  let weightSummary: ReactNode;
  let weightTone: ModuleTone = "default";
  let aeroSummary: ReactNode;
  let windSummary: ReactNode;
  let materialsSummary: ReactNode;
  let costSummary: ReactNode;
  let weaknessesSummary: ReactNode;
  let weaknessesTone: ModuleTone = "default";
  let weaknessesOpen = false;

  if (analysis) {
    const advisorBadge = providers?.resolved
      ? selectedProvider ?? providers.resolved
      : null;
    advisorSummary = advisorBadge ? (
      <span className="advisor-badge">{advisorBadge}</span>
    ) : undefined;

    const wb = analysis.weight_balance;
    weightTone = statusTone(wb.stability);
    weightSummary = (
      <>
        <span>{wb.total_mass_g.toFixed(0)} g</span>
        <span className={`status-pill tone-${weightTone}`}>
          {wb.stability.label}
        </span>
      </>
    );

    const aero = analysis.aerodynamics;
    if (aero.summary) {
      aeroSummary = <span className="trunc">{aero.summary}</span>;
    } else if (aero.metrics.length > 0) {
      const m = aero.metrics[0];
      aeroSummary = (
        <span>
          {m.label} {formatValue(m.value)}
          {m.unit}
        </span>
      );
    }

    const wind = analysis.wind;
    windSummary = wind
      ? `${Math.round(wind.recommended_max_wind_ms * MS_TO_KMH)} km/h`
      : "n/a";

    const recName = materialName ?? analysis.recommended_material?.name ?? null;
    materialsSummary = recName ?? "auto";

    const cost = analysis.cost;
    costSummary = cost
      ? `${cost.filament_cost.toFixed(2)} ${cost.currency}`
      : "n/a";

    const n = analysis.weaknesses.length;
    weaknessesSummary = n > 0 ? `${n} flag${n === 1 ? "" : "s"}` : "None";
    weaknessesTone = n > 0 ? "warn" : "default";
    weaknessesOpen = n > 0;
  }

  return (
    <section className="panel analysis">
      <h2 className="panel-title">
        <span className="label">Analysis</span>
        {status === "saving" && <span className="panel-tag saving">saving</span>}
      </h2>

      {!analysis ? (
        <p className="muted-text">Computing analysis...</p>
      ) : (
        <>
          <div className="module-toolbar">
            <span className="module-toolbar-label">Modules</span>
            <div className="module-toolbar-actions">
              <button
                type="button"
                className="module-toolbar-btn"
                onClick={() => setModuleGroupOpen("analysis", true)}
              >
                Expand all
              </button>
              <button
                type="button"
                className="module-toolbar-btn"
                onClick={() => setModuleGroupOpen("analysis", false)}
              >
                Collapse all
              </button>
            </div>
          </div>

          <div className="analysis-body">
            <Module id="advisor" title="Design advisor" summary={advisorSummary}>
              <AdvisorCard />
            </Module>

            <Module
              id="weight"
              title="Weight and balance"
              summary={weightSummary}
              tone={weightTone}
              defaultOpen
            >
              <WeightBalanceBody analysis={analysis} />
            </Module>

            <Module id="aero" title="Aerodynamics" summary={aeroSummary} defaultOpen>
              <AeroBody analysis={analysis} />
            </Module>

            <Module id="wind" title="Wind envelope" summary={windSummary}>
              <WindPanel wind={analysis.wind} />
            </Module>

            <Module
              id="materials"
              title="Materials and print"
              summary={materialsSummary}
            >
              <MaterialsPrintBody analysis={analysis} />
            </Module>

            {analysis.cost && (
              <Module id="cost" title="Cost" summary={costSummary}>
                <CostBody analysis={analysis} />
              </Module>
            )}

            <Module
              id="weaknesses"
              title="Weaknesses"
              summary={weaknessesSummary}
              tone={weaknessesTone}
              defaultOpen={weaknessesOpen}
            >
              <WeaknessesBody analysis={analysis} />
            </Module>
          </div>
        </>
      )}

      <div className="export">
        <span className="label small">Export</span>
        <ExportLinks id={currentId} />
      </div>
    </section>
  );
}
