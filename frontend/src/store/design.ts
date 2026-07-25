// Central editor state. One store holds the design list plus the currently
// open design (name, params, computed weight/balance). Any change to params
// schedules two debounced side effects:
//   - ~250ms: recompute weight/balance via the analysis endpoint
//   - ~600ms: autosave the design via PATCH
// A monotonic generation counter guards against stale analysis responses
// clobbering fresher params.

import { create } from "zustand";

import { api } from "../api/client";
import type {
  Component,
  Design,
  DesignParams,
  DesignSummary,
  Geometry,
  VehicleType,
  WeightBalance,
} from "../schemas/types";

export type Axis = 0 | 1 | 2;

export type EditorStatus =
  | "idle"
  | "loading"
  | "ready"
  | "saving"
  | "error";

interface DesignState {
  designs: DesignSummary[];
  currentId: number | null;
  vehicleType: VehicleType | null;
  name: string;
  params: DesignParams | null;
  weightBalance: WeightBalance | null;
  status: EditorStatus;
  error: string | null;

  refreshList: () => Promise<void>;
  newDesign: (type: VehicleType) => Promise<void>;
  openDesign: (id: number) => Promise<void>;
  setName: (name: string) => void;
  setGeometryField: (key: string, value: number) => void;
  setComponentMass: (id: string, value: number) => void;
  setComponentPosition: (id: string, axis: Axis, value: number) => void;
  deleteCurrent: () => Promise<void>;
}

const ANALYSIS_DEBOUNCE_MS = 250;
const SAVE_DEBOUNCE_MS = 600;

let analysisTimer: ReturnType<typeof setTimeout> | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;
// Bumped on every params change; analysis responses only land if still current.
let paramsGeneration = 0;

function errMsg(err: unknown): string {
  return err instanceof Error ? err.message : "request failed";
}

export const useDesignStore = create<DesignState>((set, get) => {
  async function runAnalysis(generation: number): Promise<void> {
    const { vehicleType, params } = get();
    if (!vehicleType || !params) return;
    try {
      const wb = await api.weightBalance(vehicleType, params);
      // Discard if params moved on while the request was in flight.
      if (generation !== paramsGeneration) return;
      set({ weightBalance: wb });
    } catch (err) {
      if (generation !== paramsGeneration) return;
      set({ status: "error", error: errMsg(err) });
    }
  }

  async function runSave(): Promise<void> {
    const { currentId, name, params } = get();
    if (currentId === null || !params) return;
    set({ status: "saving" });
    try {
      await api.updateDesign(currentId, { name, params });
      // Reflect the name change in the sidebar list without a full refetch.
      set((s) => ({
        status: "ready",
        designs: s.designs.map((d) =>
          d.id === currentId ? { ...d, name } : d,
        ),
      }));
    } catch (err) {
      set({ status: "error", error: errMsg(err) });
    }
  }

  function scheduleAnalysis(): void {
    if (analysisTimer) clearTimeout(analysisTimer);
    const generation = paramsGeneration;
    analysisTimer = setTimeout(() => {
      void runAnalysis(generation);
    }, ANALYSIS_DEBOUNCE_MS);
  }

  function scheduleSave(): void {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      void runSave();
    }, SAVE_DEBOUNCE_MS);
  }

  // Applies an immutable params update and kicks off both debounced effects.
  function commitParams(next: DesignParams): void {
    paramsGeneration += 1;
    set({ params: next });
    scheduleAnalysis();
    scheduleSave();
  }

  async function loadDesign(design: Design): Promise<void> {
    paramsGeneration += 1;
    set({
      currentId: design.id,
      vehicleType: design.vehicle_type,
      name: design.name,
      params: design.params,
      weightBalance: null,
      status: "loading",
      error: null,
    });
    const generation = paramsGeneration;
    try {
      const wb = await api.weightBalance(design.vehicle_type, design.params);
      if (generation !== paramsGeneration) return;
      set({ weightBalance: wb, status: "ready" });
    } catch (err) {
      if (generation !== paramsGeneration) return;
      set({ status: "error", error: errMsg(err) });
    }
  }

  return {
    designs: [],
    currentId: null,
    vehicleType: null,
    name: "",
    params: null,
    weightBalance: null,
    status: "idle",
    error: null,

    refreshList: async () => {
      try {
        const designs = await api.listDesigns();
        set({ designs });
      } catch (err) {
        set({ status: "error", error: errMsg(err) });
      }
    },

    newDesign: async (type) => {
      set({ status: "loading", error: null });
      try {
        const name = defaultName(type);
        const design = await api.createDesign({ name, vehicle_type: type });
        await get().refreshList();
        await loadDesign(design);
      } catch (err) {
        set({ status: "error", error: errMsg(err) });
      }
    },

    openDesign: async (id) => {
      if (get().currentId === id) return;
      set({ status: "loading", error: null });
      try {
        const design = await api.getDesign(id);
        await loadDesign(design);
      } catch (err) {
        set({ status: "error", error: errMsg(err) });
      }
    },

    setName: (name) => {
      set({ name });
      scheduleSave();
    },

    setGeometryField: (key, value) => {
      const { params } = get();
      if (!params) return;
      const geometry = { ...params.geometry, [key]: value } as Geometry;
      commitParams({ ...params, geometry });
    },

    setComponentMass: (id, value) => {
      const { params } = get();
      if (!params) return;
      const components: Component[] = params.components.map((c) =>
        c.id === id ? { ...c, mass_g: value } : c,
      );
      commitParams({ ...params, components });
    },

    setComponentPosition: (id, axis, value) => {
      const { params } = get();
      if (!params) return;
      const components: Component[] = params.components.map((c) => {
        if (c.id !== id) return c;
        const position_mm: [number, number, number] = [...c.position_mm];
        position_mm[axis] = value;
        return { ...c, position_mm };
      });
      commitParams({ ...params, components });
    },

    deleteCurrent: async () => {
      const { currentId } = get();
      if (currentId === null) return;
      set({ status: "loading" });
      try {
        await api.deleteDesign(currentId);
        set({
          currentId: null,
          vehicleType: null,
          name: "",
          params: null,
          weightBalance: null,
          status: "idle",
        });
        await get().refreshList();
        const remaining = get().designs;
        if (remaining.length > 0) {
          await get().openDesign(remaining[0].id);
        }
      } catch (err) {
        set({ status: "error", error: errMsg(err) });
      }
    },
  };
});

function defaultName(type: VehicleType): string {
  const label = type.charAt(0).toUpperCase() + type.slice(1);
  return `New ${label}`;
}
