// Upload-your-own-model module: pick one or more mesh files (or a zip), name the
// design, choose a vehicle type and an optional mass, then upload and simulate.
// Shows a real progress bar while bytes go up, then a "processing" state while
// the server decimates the mesh, and surfaces failures next to the file field.

import { useRef, useState } from "react";

import type { VehicleType } from "../schemas/types";
import { useDesignStore } from "../store/design";
import { NumberRow } from "./Controls";
import { Module } from "./Module";
import { StatusIcon } from "./StatusIcon";

const VEHICLES: VehicleType[] = ["drone", "plane", "rocket"];
const ACCEPT = ".stl,.obj,.ply,.3mf,.zip";

function baseName(filename: string): string {
  const dot = filename.lastIndexOf(".");
  return dot > 0 ? filename.slice(0, dot) : filename;
}

export function UploadPanel() {
  const uploading = useDesignStore((s) => s.uploading);
  const progress = useDesignStore((s) => s.uploadProgress);
  const uploadError = useDesignStore((s) => s.uploadError);
  const uploadDesign = useDesignStore((s) => s.uploadDesign);

  const [files, setFiles] = useState<File[]>([]);
  const [name, setName] = useState("");
  const [vehicleType, setVehicleType] = useState<VehicleType>("drone");
  const [mass, setMass] = useState<number | null>(null);
  const [nameTouched, setNameTouched] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const onPick = (list: FileList | null) => {
    const arr = list ? Array.from(list) : [];
    setFiles(arr);
    if (arr.length > 0 && !nameTouched) setName(baseName(arr[0].name));
  };

  const canSubmit = files.length > 0 && name.trim().length > 0 && !uploading;

  const submit = async () => {
    if (!canSubmit) return;
    await uploadDesign(files, name.trim(), vehicleType, mass);
    // Clear the picker only on success so a failure keeps the selection.
    if (useDesignStore.getState().uploadError === null) {
      setFiles([]);
      setName("");
      setMass(null);
      setNameTouched(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const pct = Math.round((progress ?? 0) * 100);
  const processing = uploading && pct >= 100;

  return (
    <Module id="upload" title="Upload model" group="left" defaultOpen={false} summary={uploading ? `${pct}%` : ".stl .obj .3mf"}>
      <div className="nrow">
        <span className="srow-label" id="upload-files-label">
          Files
        </span>
        <label className={`file-pick${uploadError ? " has-error" : ""}`}>
          <input
            ref={inputRef}
            type="file"
            className="visually-hidden"
            accept={ACCEPT}
            multiple
            disabled={uploading}
            aria-labelledby="upload-files-label"
            onChange={(e) => onPick(e.target.files)}
          />
          <span className="file-pick-text">
            {files.length > 0 ? files.map((f) => f.name).join(", ") : "Choose files"}
          </span>
        </label>
      </div>

      {uploadError && (
        <p className="field-error" role="alert">
          <StatusIcon tone="unstable" />
          <span>Import failed: {uploadError}</span>
        </p>
      )}

      <div className="nrow">
        <label className="srow-label" htmlFor="upload-name">
          Name
        </label>
        <input
          id="upload-name"
          className="text-field"
          value={name}
          placeholder="Model name"
          disabled={uploading}
          onChange={(e) => {
            setName(e.target.value);
            setNameTouched(true);
          }}
        />
      </div>

      <div className="nrow">
        <span className="srow-label">Type</span>
        <div className="seg" role="radiogroup" aria-label="Vehicle type">
          {VEHICLES.map((v) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={v === vehicleType}
              disabled={uploading}
              className={`seg-btn${v === vehicleType ? " active" : ""}`}
              onClick={() => setVehicleType(v)}
            >
              {v}
            </button>
          ))}
        </div>
      </div>

      <NumberRow label="Mass" unit="g" min={0} placeholder="optional" value={mass} onChange={setMass} onClear={() => setMass(null)} />

      {uploading && (
        <div className="progress-wrap">
          <div
            className="progress"
            role="progressbar"
            aria-label="Upload progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
          >
            <span style={{ transform: `scaleX(${pct / 100})` }} />
          </div>
          <span className="progress-text">{processing ? "processing mesh" : `uploading ${pct}%`}</span>
        </div>
      )}

      <button type="button" className="btn primary block" disabled={!canSubmit} onClick={() => void submit()}>
        {uploading ? "Uploading" : uploadError ? "Retry upload" : "Upload and simulate"}
      </button>
    </Module>
  );
}
