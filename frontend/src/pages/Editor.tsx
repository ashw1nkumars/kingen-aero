// Editor shell: three columns. Left rail holds the design list and the
// geometry/component editors; the centre is the 3D viewer (the star); the right
// rail is the analysis readout. On mount we load the design list and open the
// first design, or invite the user to create one.

import { useEffect } from "react";

import { AnalysisPanel } from "../components/AnalysisPanel";
import { ComponentsPanel } from "../components/ComponentsPanel";
import { DesignSidebar } from "../components/DesignSidebar";
import { GeometryPanel } from "../components/GeometryPanel";
import { ImportedModelCard } from "../components/ImportedModelCard";
import { SpecPanel } from "../components/SpecPanel";
import type { VehicleType } from "../schemas/types";
import { Scene } from "../three/Scene";
import { useDesignStore } from "../store/design";

const VEHICLES: VehicleType[] = ["drone", "plane", "rocket"];

function EmptyState() {
  const newDesign = useDesignStore((s) => s.newDesign);
  return (
    <div className="empty-state">
      <span className="eyebrow">No design open</span>
      <h2>Start a new build</h2>
      <p>Pick a vehicle type to seed a recommended base model, then tune it.</p>
      <div className="vehicle-picker large">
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
  );
}

export function Editor() {
  const refreshList = useDesignStore((s) => s.refreshList);
  const openDesign = useDesignStore((s) => s.openDesign);
  const geometry = useDesignStore((s) => s.params?.geometry ?? null);
  const source = useDesignStore((s) => s.params?.source ?? "parametric");
  const meshBbox = useDesignStore((s) => s.params?.mesh?.bbox_mm ?? null);
  const parts = useDesignStore((s) => s.params?.parts ?? []);
  const currentId = useDesignStore((s) => s.currentId);
  const weightBalance = useDesignStore((s) => s.analysis?.weight_balance ?? null);
  const windEnvelope = useDesignStore((s) => s.analysis?.wind ?? null);
  const windSpeedMs = useDesignStore((s) => s.windSpeedMs);
  const windDirDeg = useDesignStore((s) => s.windDirDeg);
  const error = useDesignStore((s) => s.error);
  const status = useDesignStore((s) => s.status);

  useEffect(() => {
    let alive = true;
    void (async () => {
      await refreshList();
      if (!alive) return;
      const state = useDesignStore.getState();
      if (state.currentId === null && state.designs.length > 0) {
        await openDesign(state.designs[0].id);
      }
    })();
    return () => {
      alive = false;
    };
  }, [refreshList, openDesign]);

  return (
    <div className="editor">
      <aside className="col-left">
        <DesignSidebar />
        {source === "upload" ? <ImportedModelCard /> : <GeometryPanel />}
        <SpecPanel />
        <ComponentsPanel />
      </aside>

      <section className="col-center">
        {geometry ? (
          <Scene
            geometry={geometry}
            weightBalance={weightBalance}
            windEnvelope={windEnvelope}
            windSpeedMs={windSpeedMs}
            windDirDeg={windDirDeg}
            source={source}
            designId={currentId}
            meshBbox={meshBbox}
            parts={parts}
          />
        ) : (
          <EmptyState />
        )}
      </section>

      <aside className="col-right">
        {geometry ? (
          <AnalysisPanel />
        ) : (
          <section className="panel">
            <p className="muted-text">
              {status === "error" && error
                ? `Error: ${error}`
                : "Open or create a design to see its analysis."}
            </p>
          </section>
        )}
      </aside>
    </div>
  );
}
