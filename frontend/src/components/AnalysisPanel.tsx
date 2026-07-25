// Analysis readout: total mass, centre of gravity, and the stability verdict
// with a coloured status pill and a horizontal gauge that places the metric
// value against the target band parsed from the target string. Plus STL / 3MF
// export links that download via the export endpoint.

import { api } from "../api/client";
import type { Stability } from "../schemas/types";
import { useDesignStore } from "../store/design";

type Tone = "ok" | "warn" | "bad";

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
  const weightBalance = useDesignStore((s) => s.weightBalance);
  const currentId = useDesignStore((s) => s.currentId);
  const status = useDesignStore((s) => s.status);

  const st = weightBalance?.stability ?? null;
  const tone: Tone | null = st ? statusTone(st) : null;

  return (
    <section className="panel analysis">
      <h2 className="panel-title">
        <span className="label">Analysis</span>
        {status === "saving" && <span className="panel-tag saving">saving</span>}
      </h2>

      {!weightBalance ? (
        <p className="muted-text">Computing weight and balance...</p>
      ) : (
        <>
          <div className="metric-grid">
            <div className="metric">
              <span className="metric-label">Total mass</span>
              <span className="metric-value">
                {weightBalance.total_mass_g.toFixed(0)}
                <span className="metric-unit">g</span>
              </span>
            </div>
            <div className="metric">
              <span className="metric-label">CG (mm)</span>
              <span className="metric-value cg">
                {weightBalance.cg_mm.map((v) => v.toFixed(0)).join(", ")}
              </span>
            </div>
          </div>

          {st && tone && (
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
          )}
        </>
      )}

      <div className="export">
        <span className="label small">Export</span>
        <ExportLinks id={currentId} />
      </div>
    </section>
  );
}
