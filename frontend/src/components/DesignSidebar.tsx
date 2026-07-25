// Left-rail design manager: the saved-design list, a vehicle-type picker to
// spin up a new design, plus a rename field and delete control for the open one.

import type { VehicleType } from "../schemas/types";
import { useDesignStore } from "../store/design";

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
    <section className="panel sidebar">
      <h2 className="panel-title">
        <span className="label">Designs</span>
        <span className="panel-tag">{designs.length}</span>
      </h2>

      <ul className="design-list">
        {designs.map((d) => (
          <li key={d.id}>
            <button
              type="button"
              className={`design-item${d.id === currentId ? " active" : ""}`}
              onClick={() => void openDesign(d.id)}
            >
              <span className="design-name">{d.name}</span>
              <span className="design-type">{d.vehicle_type}</span>
            </button>
          </li>
        ))}
        {designs.length === 0 && <li className="empty-hint">No designs yet.</li>}
      </ul>

      <div className="new-design">
        <span className="mini-label">New design</span>
        <div className="vehicle-picker">
          {VEHICLES.map((v) => (
            <button
              key={v}
              type="button"
              className="chip"
              onClick={() => void newDesign(v)}
            >
              {v}
            </button>
          ))}
        </div>
      </div>

      {currentId !== null && (
        <div className="current-meta">
          <label className="field">
            <span className="field-label">Name</span>
            <input
              className="text-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <button
            type="button"
            className="btn danger"
            onClick={() => {
              if (window.confirm("Delete this design?")) void deleteCurrent();
            }}
          >
            Delete design
          </button>
        </div>
      )}
    </section>
  );
}
