// Left-rail module shown in place of the Geometry sliders when the open design
// is an upload (params.source === "upload"): the mesh facts returned with the
// upload, plus a note that the analysis is estimated from the bounding box.

import { useDesignStore } from "../store/design";
import { Module } from "./Module";

// The bounding box is either [minx, miny, minz, maxx, maxy, maxz] or extents
// [sx, sy, sz]; render the three side lengths in millimetres either way.
export function bboxDims(bbox: number[]): string {
  const dims =
    bbox.length >= 6
      ? [bbox[3] - bbox[0], bbox[4] - bbox[1], bbox[5] - bbox[2]]
      : bbox.slice(0, 3);
  if (dims.length === 0) return "n/a";
  return `${dims.map((d) => Math.round(Math.abs(d))).join(" x ")} mm`;
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="kv">
      <span className="kv-k">{k}</span>
      <span className="kv-v" title={v}>
        {v}
      </span>
    </div>
  );
}

export function ImportedModelCard() {
  const mesh = useDesignStore((s) => s.params?.mesh ?? null);
  if (!mesh) return null;

  return (
    <Module id="imported" title="Imported model" group="left" defaultOpen summary="upload">
      <Row k="File" v={mesh.filename} />
      <Row k="Faces" v={mesh.faces.toLocaleString("en-US")} />
      <Row k="Bounding box" v={bboxDims(mesh.bbox_mm)} />
      <Row k="Surface area" v={`${mesh.surface_area_cm2.toFixed(1)} cm2`} />
      {mesh.volume_cm3 !== null && <Row k="Volume" v={`${mesh.volume_cm3.toFixed(1)} cm3`} />}
      <Row k="Watertight" v={mesh.watertight ? "yes" : "no"} />
      <p className="note">Analysis is estimated from your mesh bounding box (approximate).</p>
    </Module>
  );
}
