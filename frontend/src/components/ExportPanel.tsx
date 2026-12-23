// Bottom of the left rail: the advisory print settings as a two-column mono
// list, then one primary `Export STL` button with a small menu for 3MF.
// Space for the list is reserved so the button never moves when data arrives.

import { useEffect, useRef, useState } from "react";

import { api } from "../api/client";
import { useDesignStore } from "../store/design";

type Fmt = "stl" | "3mf";

export function ExportPanel() {
  const currentId = useDesignStore((s) => s.currentId);
  const ps = useDesignStore((s) => s.analysis?.print_settings ?? null);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const rows: [string, string][] = [
    ["Material", ps ? ps.material : "--"],
    ["Layer", ps ? `${ps.layer_height_mm.toFixed(2)} mm` : "--"],
    ["Infill", ps ? `${ps.infill_pct} %` : "--"],
    ["Walls", ps ? String(ps.walls) : "--"],
    ["Nozzle / bed", ps ? `${ps.nozzle_c} / ${ps.bed_c} C` : "--"],
    ["Supports", ps ? (ps.supports ? "yes" : "no") : "--"],
  ];

  const href = (fmt: Fmt) => (currentId === null ? undefined : api.exportUrl(currentId, fmt));
  const disabled = currentId === null;

  return (
    <div className="export">
      <div className="export-head">
        <span className="section-label">Export</span>
        <span className="section-hint">advisory</span>
      </div>
      <dl className="export-list">
        {rows.map(([k, v]) => (
          <div className="kv" key={k}>
            <dt className="kv-k">{k}</dt>
            <dd className="kv-v">{v}</dd>
          </div>
        ))}
      </dl>

      <div className="split" ref={ref}>
        {disabled ? (
          <span className="btn primary split-main is-disabled" aria-disabled="true">
            Export STL
          </span>
        ) : (
          <a className="btn primary split-main" href={href("stl")} download>
            Export STL
          </a>
        )}
        <button
          type="button"
          className="btn primary split-toggle"
          aria-label="More export formats"
          aria-haspopup="menu"
          aria-expanded={open}
          disabled={disabled}
          onClick={() => setOpen((v) => !v)}
        >
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4.5 6.25 8 9.75l3.5-3.5" />
          </svg>
        </button>
        {open && !disabled && (
          <div className="menu" role="menu">
            <a role="menuitem" className="menu-item" href={href("3mf")} download onClick={() => setOpen(false)}>
              <span>Export 3MF</span>
              <span className="menu-hint">.3mf</span>
            </a>
            <a role="menuitem" className="menu-item" href={href("stl")} download onClick={() => setOpen(false)}>
              <span>Export STL</span>
              <span className="menu-hint">.stl</span>
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
