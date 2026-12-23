// Editor shell: instrument bar above (App), then three columns: the design rail
// (list, geometry, build inputs, components, export), the 3D viewport as the hero,
// and the analysis rail. Under 900 px the viewport takes the top half and the two
// rails become tabs in a bottom sheet. On mount we load the design list and open
// the first design, or show the matching empty / error state.

import { useCallback, useEffect, useState } from "react";

import { AnalysisPanel } from "../components/AnalysisPanel";
import { ComponentsPanel } from "../components/ComponentsPanel";
import { DesignSidebar } from "../components/DesignSidebar";
import { ExportPanel } from "../components/ExportPanel";
import { GeometryPanel } from "../components/GeometryPanel";
import { ImportedModelCard } from "../components/ImportedModelCard";
import { SpecPanel } from "../components/SpecPanel";
import { StatusIcon } from "../components/StatusIcon";
import { ViewportHud } from "../components/ViewportHud";
import type { VehicleType } from "../schemas/types";
import { Scene } from "../three/Scene";
import type { ViewPreset } from "../three/Scene";
import { useDesignStore } from "../store/design";

const VEHICLES: VehicleType[] = ["drone", "plane", "rocket"];

function StatePanel({ children }: { children: React.ReactNode }) {
  return <div className="viewport-state">{children}</div>;
}

function NoDesigns() {
  const newDesign = useDesignStore((s) => s.newDesign);
  return (
    <StatePanel>
      <span className="eyebrow">No designs yet</span>
      <h2>Start a new build</h2>
      <p>Pick a vehicle type to seed a recommended base model, then tune it. Or upload a mesh from the left rail.</p>
      <div className="seg large">
        {VEHICLES.map((v) => (
          <button key={v} type="button" className="seg-btn" onClick={() => void newDesign(v)}>
            {v}
          </button>
        ))}
      </div>
    </StatePanel>
  );
}

function BackendDown({ onRetry }: { onRetry: () => void }) {
  const error = useDesignStore((s) => s.error);
  return (
    <StatePanel>
      <StatusIcon tone="unstable" size={20} />
      <span className="eyebrow unstable">Backend unreachable</span>
      <h2>The API is not answering</h2>
      <p>
        The editor needs the Kingen Aero API ({error ?? "no response"}). Start it with <code>make up</code>, then retry.
      </p>
      <button type="button" className="btn" onClick={onRetry}>
        Retry
      </button>
    </StatePanel>
  );
}

function LoadingViewport() {
  return (
    <StatePanel>
      <span className="eyebrow">Loading</span>
      <p>Fetching your designs.</p>
    </StatePanel>
  );
}

export function Editor({ onRetry }: { onRetry: () => void | Promise<void> }) {
  const refreshList = useDesignStore((s) => s.refreshList);
  const openDesign = useDesignStore((s) => s.openDesign);
  const geometry = useDesignStore((s) => s.params?.geometry ?? null);
  const source = useDesignStore((s) => s.params?.source ?? "parametric");
  const meshBbox = useDesignStore((s) => s.params?.mesh?.bbox_mm ?? null);
  const currentId = useDesignStore((s) => s.currentId);
  const weightBalance = useDesignStore((s) => s.analysis?.weight_balance ?? null);
  const windEnvelope = useDesignStore((s) => s.analysis?.wind ?? null);
  const windSpeedMs = useDesignStore((s) => s.windSpeedMs);
  const windDirDeg = useDesignStore((s) => s.windDirDeg);
  const designCount = useDesignStore((s) => s.designs.length);
  const status = useDesignStore((s) => s.status);

  const [tab, setTab] = useState<"design" | "analysis">("design");
  const [view, setView] = useState<ViewPreset>("iso");
  const [viewNonce, setViewNonce] = useState(0);
  const [windOn, setWindOn] = useState(true);
  const [listLoaded, setListLoaded] = useState(false);

  const load = useCallback(async () => {
    await refreshList();
    setListLoaded(true);
    const state = useDesignStore.getState();
    if (state.currentId === null && state.designs.length > 0) {
      await openDesign(state.designs[0].id);
    }
  }, [refreshList, openDesign]);

  useEffect(() => {
    void load();
  }, [load]);

  const retry = () => {
    void onRetry();
    void load();
  };

  const backendDown = listLoaded && status === "error" && designCount === 0 && currentId === null;

  let stage: React.ReactNode;
  if (geometry) {
    stage = (
      <>
        <Scene
          geometry={geometry}
          weightBalance={weightBalance}
          windEnvelope={windEnvelope}
          windSpeedMs={windSpeedMs}
          windDirDeg={windDirDeg}
          source={source}
          designId={currentId}
          meshBbox={meshBbox}
          view={view}
          viewNonce={viewNonce}
          windOn={windOn}
        />
        <ViewportHud
          view={view}
          onView={(v) => {
            setView(v);
            setViewNonce((n) => n + 1);
          }}
          windOn={windOn}
          onWind={setWindOn}
        />
      </>
    );
  } else if (backendDown) {
    stage = <BackendDown onRetry={retry} />;
  } else if (!listLoaded || status === "loading") {
    stage = <LoadingViewport />;
  } else {
    stage = <NoDesigns />;
  }

  return (
    <div className={`editor tab-${tab}`}>
      <aside className="rail rail-left" aria-label="Design">
        <div className="rail-scroll">
          <DesignSidebar />
          {geometry && (source === "upload" ? <ImportedModelCard /> : <GeometryPanel />)}
          <SpecPanel />
          <ComponentsPanel />
        </div>
        <ExportPanel />
      </aside>

      <section className="viewport" aria-label="3D viewport">
        {stage}
      </section>

      <aside className="rail rail-right" aria-label="Analysis">
        {geometry ? (
          <div className="rail-scroll">
            <AnalysisPanel />
          </div>
        ) : (
          <div className="rail-state">
            <p className="state-title">No data yet</p>
            <p className="note">Open or create a design to see its analysis.</p>
          </div>
        )}
      </aside>

      <div className="sheet-tabs" role="tablist" aria-label="Panels">
        {(["design", "analysis"] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            className={`sheet-tab${tab === t ? " active" : ""}`}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>
    </div>
  );
}
