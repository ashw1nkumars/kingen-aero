// Build-inputs editor: the physical build parameters that feed the aerodynamics
// and recommendation analysis (use case, battery, motor, payload). Every edit
// routes through setSpecField, which drives the debounced analysis and the
// specification autosave.

import { useDesignStore } from "../store/design";
import { NumberRow } from "./Controls";
import { Module } from "./Module";

// Values chosen so the substrings match the backend use-case keyword buckets.
const USE_CASES: { value: string; label: string }[] = [
  { value: "general", label: "General" },
  { value: "racing / lightweight", label: "Racing / lightweight" },
  { value: "durable / outdoor", label: "Durable / outdoor" },
  { value: "budget / prototype", label: "Budget / prototype" },
];

export function SpecPanel() {
  const params = useDesignStore((s) => s.params);
  const spec = useDesignStore((s) => s.spec);
  const setSpecField = useDesignStore((s) => s.setSpecField);

  if (!params) return null;

  const num = (path: string) => (v: number) => setSpecField(path, v);
  const clear = (path: string) => () => setSpecField(path, null);

  return (
    <Module id="spec" title="Build inputs" group="left" defaultOpen>
      <div className="nrow">
        <label className="srow-label" htmlFor="use-case">
          Use case
        </label>
        <select
          id="use-case"
          className="select compact"
          value={spec.use_case}
          onChange={(e) => setSpecField("use_case", e.target.value)}
        >
          {USE_CASES.map((u) => (
            <option key={u.value} value={u.value}>
              {u.label}
            </option>
          ))}
        </select>
      </div>

      <p className="group-label">Battery</p>
      <NumberRow label="Mass" unit="g" min={0} value={spec.battery.mass_g} onChange={num("battery.mass_g")} />
      <NumberRow label="Capacity" unit="mAh" min={0} step={50} value={spec.battery.capacity_mah} onChange={num("battery.capacity_mah")} />
      <NumberRow label="Cells" unit="S" min={1} value={spec.battery.cells} onChange={num("battery.cells")} />
      <NumberRow label="Voltage" unit="V" min={0} step={0.1} value={spec.battery.voltage_v} onChange={num("battery.voltage_v")} />

      <p className="group-label">Motor</p>
      <NumberRow
        label="Max thrust"
        unit="g"
        min={0}
        step={10}
        placeholder="auto"
        value={spec.motor.max_thrust_g}
        onChange={num("motor.max_thrust_g")}
        onClear={clear("motor.max_thrust_g")}
      />
      <NumberRow label="Count" min={1} value={spec.motor.count} onChange={num("motor.count")} />

      <p className="group-label">Payload</p>
      <NumberRow label="Mass" unit="g" min={0} value={spec.payload_g} onChange={num("payload_g")} />
    </Module>
  );
}
