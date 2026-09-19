// Shown in the left rail in place of the Geometry sliders when the open design
// is an upload (params.source === "upload"). Surfaces the mesh facts returned
// with the upload plus a note that the analysis is approximated from the mesh
// bounding box. The Build inputs, Components and Analysis panels are unaffected.

import { useDesignStore } from "../store/design";
import { Module } from "./Module";

// The bounding box is either [minx, miny, minz, maxx, maxy, maxz] or extents
// [sx, sy, sz]; render the three side lengths in millimetres either way.
function bboxDims(bbox: number[]): string {
  let dims: number[];
  if (bbox.length >= 6) {
    dims = [bbox[3] - bbox[0], bbox[4] - bbox[1], bbox[5] - bbox[2]];
  } else {
    dims = bbox.slice(0, 3);
  }
  if (dims.length === 0) return "n/a";
  return `${dims.map((d) => Math.round(Math.abs(d))).join(" x ")} mm`;
}

export function ImportedModelCard() {
  const mesh = useDesignStore((s) => s.params?.mesh ?? null);
  const parts = useDesignStore((s) => s.params?.parts ?? []);
  const components = useDesignStore((s) => s.params?.components ?? []);
  if (!mesh) return null;

  return (
    <Module
      id="imported"
      title="Imported model"
      group="left"
      defaultOpen
      summary={<span className="panel-tag">upload</span>}
    >
      <div className="kv-card">
        <div className="kv-row">
          <span className="kv-label">File</span>
          <span className="kv-value">{mesh.filename}</span>
        </div>
        <div className="kv-row">
          <span className="kv-label">Faces</span>
          <span className="kv-value">{mesh.faces.toLocaleString()}</span>
        </div>
        <div className="kv-row">
          <span className="kv-label">Bounding box</span>
          <span className="kv-value">{bboxDims(mesh.bbox_mm)}</span>
        </div>
        <div className="kv-row">
          <span className="kv-label">Surface area</span>
          <span className="kv-value">{mesh.surface_area_cm2.toFixed(1)} cm2</span>
        </div>
        {mesh.volume_cm3 !== null && (
          <div className="kv-row">
            <span className="kv-label">Volume</span>
            <span className="kv-value">{mesh.volume_cm3.toFixed(1)} cm3</span>
          </div>
        )}
        <div className="kv-row">
          <span className="kv-label">Watertight</span>
          <span className="kv-value">{mesh.watertight ? "yes" : "no"}</span>
        </div>
      </div>

      {parts.length > 1 && (
        <div className="kv-card">
          <div className="kv-row">
            <span className="kv-label">Parts</span>
            <span className="kv-value">{parts.length}</span>
          </div>
          {parts.map((p) => {
            const mass = components.find((c) => c.id === p.id)?.mass_g;
            return (
              <div className="kv-row" key={p.id}>
                <span className="kv-label">{p.filename}</span>
                <span className="kv-value">
                  {p.faces.toLocaleString()} faces
                  {mass !== undefined ? ` · ${mass.toFixed(0)} g` : ""}
                </span>
              </div>
            );
          })}
        </div>
      )}

      <p className="imported-note">
        Analysis is estimated from your mesh bounding box (approximate).
        {parts.length > 1 &&
          " Each part above is tracked, rendered and weighed separately."}
      </p>
    </Module>
  );
}
