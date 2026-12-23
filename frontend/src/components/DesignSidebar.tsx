// Left-rail design manager: the saved-design list, a vehicle picker to seed a
// new design, plus the rename field and delete control for the open one.

import type { VehicleType } from "../schemas/types";
import { useDesignStore } from "../store/design";
import { Module } from "./Module";
import { UploadPanel } from "./UploadPanel";

const VEHICLES: VehicleType[] = ["drone", "plane", "rocket"];

export function DesignSidebar() {
  const designs = useDesignStore((s) => s.designs);
  const currentId = useDesignStore((s) => s.currentId);
  const name = useDesignStore((s) => s.name);
  const openDesign = useDesignStore((s) => s.openDesign);
  const newDesign = useDesignStore((s) => s.newDesign);
  const deleteCurrent = useDesignStore((s) => s.deleteCurrent);
  const setName = useDesignStore((s) => s.setName);

  return (
    <>
      <Module id="designs" title="Designs" group="left" defaultOpen summary={String(designs.length)}>
        <ul className="design-list">
          {designs.map((d) => (
            <li key={d.id}>
              <button
                type="button"
                className={`design-item${d.id === currentId ? " active" : ""}`}
                aria-current={d.id === currentId ? "true" : undefined}
                onClick={() => void openDesign(d.id)}
              >
                <span className="design-name">{d.name}</span>
                <span className="design-type">{d.vehicle_type}</span>
              </button>
            </li>
          ))}
          {designs.length === 0 && <li className="empty-hint">No designs yet. Start one below.</li>}
        </ul>

        <p className="group-label">New design</p>
        <div className="seg">
          {VEHICLES.map((v) => (
            <button key={v} type="button" className="seg-btn" onClick={() => void newDesign(v)}>
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                <path d="M6 2.5v7M2.5 6h7" />
              </svg>
              {v}
            </button>
          ))}
        </div>

        {currentId !== null && (
          <>
            <p className="group-label">Current</p>
            <div className="nrow">
              <label className="srow-label" htmlFor="design-name">
                Name
              </label>
              <input
                id="design-name"
                className="text-field"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <button
              type="button"
              className="btn-text danger"
              onClick={() => {
                if (window.confirm("Delete this design?")) void deleteCurrent();
              }}
            >
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.5 8h6l.5-8" />
              </svg>
              Delete design
            </button>
          </>
        )}
      </Module>

      <UploadPanel />
    </>
  );
}
