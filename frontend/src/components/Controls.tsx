// Small shared form controls: a slider row (thin track, square thumb, value in
// an editable mono field at the right) and a plain label/value number row.

import { useId } from "react";

export function SliderRow({
  label,
  unit,
  min,
  max,
  step,
  value,
  onChange,
}: {
  label: string;
  unit?: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (value: number) => void;
}) {
  const id = useId();
  const handle = (raw: string) => {
    const n = Number(raw);
    if (raw.trim() !== "" && Number.isFinite(n)) onChange(n);
  };
  const pct = max > min ? Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100)) : 0;
  return (
    <div className="srow">
      <label className="srow-label" htmlFor={`${id}-n`}>
        {label}
      </label>
      <div className="srow-value">
        <input
          id={`${id}-n`}
          type="number"
          className="mono-input"
          step={step}
          value={value}
          onChange={(e) => handle(e.target.value)}
        />
        <span className="srow-unit">{unit ?? ""}</span>
      </div>
      <input
        type="range"
        className="range"
        aria-label={`${label}${unit ? ` (${unit})` : ""}`}
        min={min}
        max={max}
        step={step}
        value={Math.min(max, Math.max(min, value))}
        style={{ "--p": `${pct}%` } as React.CSSProperties}
        onChange={(e) => handle(e.target.value)}
      />
    </div>
  );
}

export function NumberRow({
  label,
  unit,
  value,
  placeholder,
  min,
  step = 1,
  onChange,
  onClear,
}: {
  label: string;
  unit?: string;
  value: number | null;
  placeholder?: string;
  min?: number;
  step?: number;
  onChange: (value: number) => void;
  onClear?: () => void;
}) {
  const id = useId();
  const handle = (raw: string) => {
    if (raw.trim() === "") {
      onClear?.();
      return;
    }
    const n = Number(raw);
    if (Number.isFinite(n)) onChange(n);
  };
  return (
    <div className="nrow">
      <label className="srow-label" htmlFor={id}>
        {label}
      </label>
      <div className="srow-value">
        <input
          id={id}
          type="number"
          className="mono-input"
          min={min}
          step={step}
          placeholder={placeholder}
          value={value === null ? "" : value}
          onChange={(e) => handle(e.target.value)}
        />
        <span className="srow-unit">{unit ?? ""}</span>
      </div>
    </div>
  );
}
