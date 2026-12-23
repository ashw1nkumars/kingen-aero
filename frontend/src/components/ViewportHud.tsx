// Corner HUD over the 3D viewport: top-left axes + units, top-right view presets
// and the wind toggle, bottom-left the live wind readout while wind is on.

import { MS_TO_KMH } from "../lib/instruments";
import { useDesignStore } from "../store/design";
import type { ViewPreset } from "../three/Scene";

const VIEWS: ViewPreset[] = ["top", "side", "front", "iso"];

export function ViewportHud({
  view,
  onView,
  windOn,
  onWind,
}: {
  view: ViewPreset;
  onView: (v: ViewPreset) => void;
  windOn: boolean;
  onWind: (on: boolean) => void;
}) {
  const name = useDesignStore((s) => s.name);
  const vehicle = useDesignStore((s) => s.vehicleType);
  const windSpeedMs = useDesignStore((s) => s.windSpeedMs);
  const windDirDeg = useDesignStore((s) => s.windDirDeg);

  return (
    <div className="hud">
      <div className="hud-tl" aria-hidden="true">
        <span className="hud-name">{name}</span>
        <span>{vehicle} / units mm</span>
        <span className="hud-axes">
          <span className="ax-x">X fwd</span>
          <span>Y right</span>
          <span>Z up</span>
        </span>
      </div>

      <div className="hud-tr" role="group" aria-label="Viewport controls">
        <div className="hud-seg">
          {VIEWS.map((v) => (
            <button
              key={v}
              type="button"
              className={`hud-btn${v === view ? " active" : ""}`}
              aria-pressed={v === view}
              onClick={() => onView(v)}
            >
              {v}
            </button>
          ))}
        </div>
        <button
          type="button"
          className={`hud-btn wind${windOn ? " active" : ""}`}
          aria-pressed={windOn}
          onClick={() => onWind(!windOn)}
        >
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M2 6h7.5a2 2 0 1 0-2-2M2 10h10a2 2 0 1 1-2 2M2 8h5" />
          </svg>
          wind
        </button>
      </div>

      {windOn && (
        <div className="hud-bl" aria-hidden="true">
          wind {Math.round(windSpeedMs * MS_TO_KMH)} km/h / from {String(Math.round(windDirDeg)).padStart(3, "0")} deg
        </div>
      )}
    </div>
  );
}
