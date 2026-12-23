// Component mass and position editor. Each entry shows a component's share of
// the total mass from the latest weight/balance result, with a hairline bar,
// and a four-field row for mass and the x/y/z placement (mm, design frame).

import { useDesignStore } from "../store/design";
import { Module } from "./Module";

const AXES: { axis: 0 | 1 | 2; label: string }[] = [
  { axis: 0, label: "x" },
  { axis: 1, label: "y" },
  { axis: 2, label: "z" },
];

export function ComponentsPanel() {
  const components = useDesignStore((s) => s.params?.components ?? null);
  const weightBalance = useDesignStore((s) => s.analysis?.weight_balance ?? null);
  const setComponentMass = useDesignStore((s) => s.setComponentMass);
  const setComponentPosition = useDesignStore((s) => s.setComponentPosition);

  if (!components) return null;

  const fractionById = new Map((weightBalance?.components ?? []).map((c) => [c.id, c.fraction]));

  const num = (raw: string): number | null => {
    const n = Number(raw);
    return raw.trim() !== "" && Number.isFinite(n) ? n : null;
  };

  return (
    <Module id="components" title="Components" group="left" defaultOpen summary={String(components.length)}>
      {components.map((c) => {
        const frac = fractionById.get(c.id);
        return (
          <div className="component" key={c.id}>
            <div className="component-head">
              <span className="component-label">{c.label}</span>
              {frac !== undefined && <span className="component-frac">{(frac * 100).toFixed(0)}%</span>}
            </div>
            {frac !== undefined && (
              <div className="frac-bar" aria-hidden="true">
                <span style={{ width: `${Math.min(100, frac * 100)}%` }} />
              </div>
            )}
            <div className="component-grid">
              <label className="mini">
                <span>g</span>
                <input
                  type="number"
                  className="mono-input"
                  min={0}
                  step={1}
                  aria-label={`${c.label} mass in grams`}
                  value={c.mass_g}
                  onChange={(e) => {
                    const v = num(e.target.value);
                    if (v !== null) setComponentMass(c.id, v);
                  }}
                />
              </label>
              {AXES.map(({ axis, label }) => (
                <label className="mini" key={label}>
                  <span>{label}</span>
                  <input
                    type="number"
                    className="mono-input"
                    step={1}
                    aria-label={`${c.label} ${label} position in millimetres`}
                    value={c.position_mm[axis]}
                    onChange={(e) => {
                      const v = num(e.target.value);
                      if (v !== null) setComponentPosition(c.id, axis, v);
                    }}
                  />
                </label>
              ))}
            </div>
          </div>
        );
      })}
    </Module>
  );
}
