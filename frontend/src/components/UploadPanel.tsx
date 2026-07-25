// Upload-your-own-model control, shown in the left rail beneath the "New
// design" picker. Lets the user pick one or more mesh files (or a zip), name
// the design, choose a vehicle type and an optional mass, then upload and
// simulate. On success the store opens the returned design as the current one.

import { useRef, useState } from "react";

import type { VehicleType } from "../schemas/types";
import { useDesignStore } from "../store/design";

const VEHICLES: VehicleType[] = ["drone", "plane", "rocket"];
const ACCEPT = ".stl,.obj,.ply,.3mf,.zip";

// Strip the extension so the first filename seeds a sensible default name.
function baseName(filename: string): string {
  const dot = filename.lastIndexOf(".");
  return dot > 0 ? filename.slice(0, dot) : filename;
}

export function UploadPanel() {
  const uploading = useDesignStore((s) => s.uploading);
  const uploadError = useDesignStore((s) => s.uploadError);
  const uploadDesign = useDesignStore((s) => s.uploadDesign);

  const [files, setFiles] = useState<File[]>([]);
  const [name, setName] = useState("");
  const [vehicleType, setVehicleType] = useState<VehicleType>("drone");
  const [mass, setMass] = useState("");
  // Once the user edits the name we stop overwriting it from the filename.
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
    const parsed = mass.trim() === "" ? null : Number(mass);
    const massG = parsed !== null && Number.isFinite(parsed) ? parsed : null;
    await uploadDesign(files, name.trim(), vehicleType, massG);
    // Clear the picker only on success so a failure keeps the selection.
    if (useDesignStore.getState().uploadError === null) {
      setFiles([]);
      setName("");
      setMass("");
      setNameTouched(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="upload-panel">
      <span className="mini-label">Upload model</span>

      <input
        ref={inputRef}
        type="file"
        className="file-input"
        accept={ACCEPT}
        multiple
        onChange={(e) => onPick(e.target.files)}
      />
      {files.length > 0 && (
        <span className="upload-files">
          {files.map((f) => f.name).join(", ")}
        </span>
      )}

      <label className="field">
        <span className="field-label">Name</span>
        <input
          className="text-input"
          value={name}
          placeholder="Model name"
          onChange={(e) => {
            setName(e.target.value);
            setNameTouched(true);
          }}
        />
      </label>

      <div className="vehicle-picker">
        {VEHICLES.map((v) => (
          <button
            key={v}
            type="button"
            className={`chip${v === vehicleType ? " active" : ""}`}
            onClick={() => setVehicleType(v)}
          >
            {v}
          </button>
        ))}
      </div>

      <label className="field">
        <span className="field-label">
          Mass<span className="field-unit">g</span>
        </span>
        <div className="field-row">
          <input
            type="number"
            className="num"
            min={0}
            step={1}
            value={mass}
            placeholder="optional"
            onChange={(e) => setMass(e.target.value)}
          />
        </div>
      </label>

      <button
        type="button"
        className="btn upload-btn"
        disabled={!canSubmit}
        onClick={() => void submit()}
      >
        {uploading ? (
          <>
            <span className="advisor-spinner" />
            Uploading...
          </>
        ) : (
          "Upload and simulate"
        )}
      </button>

      {uploadError && <p className="advisor-error">{uploadError}</p>}
    </div>
  );
}
