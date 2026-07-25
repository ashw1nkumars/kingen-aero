// Build-inputs editor. A compact panel of the physical build parameters that
// feed the aerodynamics and recommendation analysis: intended use case, battery,
// motor, and payload. Every edit routes through setSpecField, which drives the
// debounced analysis + specification autosave.

import { useDesignStore } from "../store/design";

// Values chosen so the substrings match the backend use-case keyword buckets.
const USE_CASES: { value: string; label: string }[] = [
  { value: "general", label: "General" },
  { value: "racing / lightweight", label: "Racing / lightweight" },
  { value: "durable / outdoor", label: "Durable / outdoor" },
  { value: "budget / prototype", label: "Budget / prototype" },
];

interface NumSpec {
  path: string;
  label: string;
  value: number | null;
  min?: number;
  step?: number;
  // When true an empty input clears the field to null (optional motor values).
  optional?: boolean;
}

function NumField({
  spec,
  onNumber,
  onClear,
}: {
  spec: NumSpec;
  onNumber: (path: string, value: number) => void;
  onClear: (path: string) => void;
}) {
  const handle = (raw: string) => {
    if (raw.trim() === "") {
      if (spec.optional) onClear(spec.path);
      return;
    }
    const n = Number(raw);
    if (Number.isFinite(n)) onNumber(spec.path, n);
  };
  return (
    <label className="mini">
      <span>{spec.label}</span>
      <input
        type="number"
        min={spec.min}
        step={spec.step ?? 1}
        value={spec.value === null ? "" : spec.value}
        placeholder={spec.optional ? "auto" : undefined}
        onChange={(e) => handle(e.target.value)}
      />
    </label>
  );
}

export function SpecPanel() {
  const params = useDesignStore((s) => s.params);
  const spec = useDesignStore((s) => s.spec);
  const setSpecField = useDesignStore((s) => s.setSpecField);

  // Only meaningful once a design is open (params drive the rest of the editor).
  if (!params) return null;

  const setNumber = (path: string, value: number) => setSpecField(path, value);
  const clear = (path: string) => setSpecField(path, null);

  const battery: NumSpec[] = [
    { path: "battery.mass_g", label: "mass g", value: spec.battery.mass_g, min: 0 },
    {
      path: "battery.capacity_mah",
      label: "cap mAh",
      value: spec.battery.capacity_mah,
      min: 0,
      step: 50,
    },
    { path: "battery.cells", label: "cells S", value: spec.battery.cells, min: 1 },
    {
      path: "battery.voltage_v",
      label: "voltage V",
      value: spec.battery.voltage_v,
      min: 0,
      step: 0.1,
    },
  ];

  const motor: NumSpec[] = [
    {
      path: "motor.max_thrust_g",
      label: "thrust g",
      value: spec.motor.max_thrust_g,
      min: 0,
      step: 10,
      optional: true,
    },
    { path: "motor.count", label: "count", value: spec.motor.count, min: 1 },
  ];

  return (
    <section className="panel">
      <h2 className="panel-title">
        <span className="label">Build inputs</span>
      </h2>

      <label className="field">
        <span className="field-label">Use case</span>
        <select
          className="select-input"
          value={spec.use_case}
          onChange={(e) => setSpecField("use_case", e.target.value)}
        >
          {USE_CASES.map((u) => (
            <option key={u.value} value={u.value}>
              {u.label}
            </option>
          ))}
        </select>
      </label>

      <div className="spec-group">
        <span className="mini-label">Battery</span>
        <div className="spec-grid">
          {battery.map((s) => (
            <NumField key={s.path} spec={s} onNumber={setNumber} onClear={clear} />
          ))}
        </div>
      </div>

      <div className="spec-group">
        <span className="mini-label">Motor</span>
        <div className="spec-grid">
          {motor.map((s) => (
            <NumField key={s.path} spec={s} onNumber={setNumber} onClear={clear} />
          ))}
        </div>
      </div>

      <div className="spec-group">
        <span className="mini-label">Payload</span>
        <div className="spec-grid">
          <NumField
            spec={{ path: "payload_g", label: "mass g", value: spec.payload_g, min: 0 }}
            onNumber={setNumber}
            onClear={clear}
          />
        </div>
      </div>
    </section>
  );
}
