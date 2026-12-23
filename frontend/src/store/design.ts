// Central editor state. One store holds the design list plus the currently
// open design (name, params, build inputs, and the full analysis payload).
// Any change to params or spec schedules debounced side effects:
//   - ~250ms: recompute the full analysis via POST /analysis/full
//   - ~600ms: autosave the design params via PATCH /designs/{id}
//   - ~600ms: persist the build inputs via PUT /designs/{id}/specification
// A monotonic generation counter guards against stale analysis responses
// clobbering fresher params or spec.

import { create } from "zustand";

import { api } from "../api/client";
import type {
  Advice,
  AnalysisFull,
  Component,
  Design,
  DesignParams,
  DesignSummary,
  Geometry,
  MaterialOut,
  ProvidersInfo,
  SpecInput,
  VehicleType,
} from "../schemas/types";

export type Axis = 0 | 1 | 2;

export type EditorStatus =
  | "idle"
  | "loading"
  | "ready"
  | "saving"
  | "error";

// Value written by the build-inputs panel: numbers, the use_case string, or
// null for optional motor fields (kv / max_thrust_g).
export type SpecValue = number | string | null;

interface DesignState {
  designs: DesignSummary[];
  currentId: number | null;
  vehicleType: VehicleType | null;
  name: string;
  params: DesignParams | null;
  spec: SpecInput;
  analysis: AnalysisFull | null;
  materials: MaterialOut[];
  materialName: string | null;
  status: EditorStatus;
  error: string | null;

  // Model upload. `uploading` gates the upload form's spinner/disabled state;
  // `uploadError` surfaces a failed upload without disturbing the open design.
  uploading: boolean;
  // 0..1 while the file bytes are going up, null when idle. Reaches 1 before
  // the server has finished decimating the mesh.
  uploadProgress: number | null;
  uploadError: string | null;
  // True while an analysis request is in flight (first load or a recompute).
  analyzing: boolean;

  // M3 live wind simulation. Client-side only: the chosen wind speed/direction
  // are compared against the envelope thresholds that arrive with the analysis.
  windSpeedMs: number;
  windDirDeg: number;

  // M4 LLM design advisor. `providers` describes the configured backend
  // (fetched once, cached). `advice` holds the latest qualitative feedback;
  // it is cleared whenever a different design opens so stale advice never
  // shows for the wrong design.
  providers: ProvidersInfo | null;
  advice: Advice | null;
  adviceLoading: boolean;
  adviceError: string | null;
  // The LLM the advisor should use for the next request; null = server default.
  selectedProvider: string | null;

  refreshList: () => Promise<void>;
  newDesign: (type: VehicleType) => Promise<void>;
  uploadDesign: (
    files: File[],
    name: string,
    vehicleType: VehicleType,
    massG: number | null,
  ) => Promise<void>;
  openDesign: (id: number) => Promise<void>;
  setName: (name: string) => void;
  setGeometryField: (key: string, value: number) => void;
  setComponentMass: (id: string, value: number) => void;
  setComponentPosition: (id: string, axis: Axis, value: number) => void;
  setSpecField: (path: string, value: SpecValue) => void;
  setMaterialName: (name: string | null) => void;
  setWindSpeedMs: (value: number) => void;
  setWindDirDeg: (value: number) => void;
  loadProviders: () => Promise<void>;
  requestAdvice: () => Promise<void>;
  setSelectedProvider: (name: string | null) => void;
  deleteCurrent: () => Promise<void>;
  reanalyze: () => void;
}

const ANALYSIS_DEBOUNCE_MS = 250;
const SAVE_DEBOUNCE_MS = 600;
const SPEC_SAVE_DEBOUNCE_MS = 600;

let analysisTimer: ReturnType<typeof setTimeout> | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;
let specSaveTimer: ReturnType<typeof setTimeout> | null = null;
// Bumped on every params/spec/material change; analysis responses only land if
// still current.
let analysisGeneration = 0;
// Reset when a design is opened so the wind slider seeds itself once (to the
// recommended wind) from the first envelope, then stays under user control
// across later debounced recomputes.
let windInitialized = false;
// Guards the one-shot providers fetch so overlapping design loads never fire
// duplicate requests. Reset on failure so a later load can retry.
let providersRequested = false;

function errMsg(err: unknown): string {
  return err instanceof Error ? err.message : "request failed";
}

// Fresh copy each time so opening a design without a stored spec never shares a
// mutable reference with another design.
function defaultSpec(): SpecInput {
  return {
    motor: { kv: null, max_thrust_g: null, mass_g: 30, count: 1 },
    battery: { mass_g: 180, capacity_mah: 1500, cells: 4, voltage_v: 14.8 },
    payload_g: 0,
    use_case: "general",
    air_density_kg_m3: 1.225,
  };
}

// Wind-state update derived from a fresh analysis. On the first envelope after a
// design opens, seed the slider to the recommended wind (headwind); afterwards
// keep the user's choice but clamp it to the current envelope's slider range so
// tweaking geometry never leaves the value out of bounds.
function windPatch(
  full: AnalysisFull,
  current: number,
): { windSpeedMs: number; windDirDeg?: number } | null {
  const env = full.wind;
  if (!env) return null;
  if (!windInitialized) {
    windInitialized = true;
    return { windSpeedMs: env.recommended_max_wind_ms, windDirDeg: 0 };
  }
  const max = env.marginal_max_wind_ms * 1.5;
  const clamped = Math.max(0, Math.min(current, max));
  return clamped === current ? null : { windSpeedMs: clamped };
}

// Immutable nested set for a dotted spec path ("battery.mass_g") or a top-level
// field ("payload_g"). Only motor / battery are nested groups.
function applySpecField(spec: SpecInput, path: string, value: SpecValue): SpecInput {
  const parts = path.split(".");
  if (parts.length === 1) {
    return { ...spec, [parts[0]]: value } as SpecInput;
  }
  const [group, field] = parts;
  if (group === "motor") {
    return { ...spec, motor: { ...spec.motor, [field]: value } };
  }
  if (group === "battery") {
    return { ...spec, battery: { ...spec.battery, [field]: value } };
  }
  return spec;
}

export const useDesignStore = create<DesignState>((set, get) => {
  async function runAnalysis(generation: number): Promise<void> {
    const { vehicleType, params, spec, materialName } = get();
    if (!vehicleType || !params) return;
    try {
      const full = await api.analysisFull(vehicleType, params, spec, materialName);
      // Discard if params/spec moved on while the request was in flight.
      if (generation !== analysisGeneration) return;
      const wind = windPatch(full, get().windSpeedMs);
      set({ analysis: full, analyzing: false, ...wind });
    } catch (err) {
      if (generation !== analysisGeneration) return;
      set({ status: "error", analyzing: false, error: errMsg(err) });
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

  async function runSpecSave(): Promise<void> {
    const { currentId, spec } = get();
    if (currentId === null) return;
    try {
      await api.setSpecification(currentId, spec);
    } catch (err) {
      set({ status: "error", error: errMsg(err) });
    }
  }

  // Bumps the generation and (re)arms the debounced analysis. Called for any
  // input that changes the analysis result: params, spec, or material choice.
  function scheduleAnalysis(): void {
    analysisGeneration += 1;
    const generation = analysisGeneration;
    set({ analyzing: true });
    if (analysisTimer) clearTimeout(analysisTimer);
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

  function scheduleSpecSave(): void {
    if (specSaveTimer) clearTimeout(specSaveTimer);
    specSaveTimer = setTimeout(() => {
      void runSpecSave();
    }, SPEC_SAVE_DEBOUNCE_MS);
  }

  // Applies an immutable params update and kicks off the debounced effects.
  function commitParams(next: DesignParams): void {
    set({ params: next });
    scheduleAnalysis();
    scheduleSave();
  }

  async function loadDesign(design: Design): Promise<void> {
    analysisGeneration += 1;
    const generation = analysisGeneration;
    // Re-seed the wind slider from this design's first envelope.
    windInitialized = false;
    set({
      currentId: design.id,
      vehicleType: design.vehicle_type,
      name: design.name,
      params: design.params,
      analysis: null,
      materialName: null,
      status: "loading",
      analyzing: true,
      error: null,
      // Drop any advice from the previously open design.
      advice: null,
      adviceLoading: false,
      adviceError: null,
    });
    // One-shot, cached, non-blocking: a providers failure must not break the
    // design load, so fetch it independently of the analysis path.
    void get().loadProviders();
    try {
      // Build inputs: fall back to defaults when none are stored yet.
      const specOut = await api.getSpecification(design.id);
      const spec = specOut?.data ?? defaultSpec();
      // Material reference list is stable; fetch it once and cache.
      let materials = get().materials;
      if (materials.length === 0) {
        materials = await api.listMaterials();
      }
      if (generation !== analysisGeneration) return;
      set({ spec, materials });

      const full = await api.analysisFull(
        design.vehicle_type,
        design.params,
        spec,
        get().materialName,
      );
      if (generation !== analysisGeneration) return;
      const wind = windPatch(full, get().windSpeedMs);
      set({ analysis: full, status: "ready", analyzing: false, ...wind });
    } catch (err) {
      if (generation !== analysisGeneration) return;
      set({ status: "error", analyzing: false, error: errMsg(err) });
    }
  }

  return {
    designs: [],
    currentId: null,
    vehicleType: null,
    name: "",
    params: null,
    spec: defaultSpec(),
    analysis: null,
    materials: [],
    materialName: null,
    status: "idle",
    error: null,
    uploading: false,
    uploadProgress: null,
    uploadError: null,
    analyzing: false,
    windSpeedMs: 0,
    windDirDeg: 0,
    providers: null,
    advice: null,
    adviceLoading: false,
    adviceError: null,
    selectedProvider: null,

    refreshList: async () => {
      try {
        const designs = await api.listDesigns();
        // A successful call clears a previous "backend unreachable" state.
        set((s) => ({
          designs,
          ...(s.status === "error" && s.currentId === null
            ? { status: "idle" as const, error: null }
            : {}),
        }));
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

    // Upload one or more mesh files (or a zip). Builds the multipart form,
    // POSTs it, then reuses loadDesign so the returned upload opens exactly like
    // any other design (spec + analysis + providers all load). Big multi-part
    // models can take several seconds, so `uploading` gates the form UI.
    uploadDesign: async (files, name, vehicleType, massG) => {
      set({ uploading: true, uploadProgress: 0, uploadError: null });
      try {
        const form = new FormData();
        for (const file of files) form.append("files", file);
        form.append("name", name);
        form.append("vehicle_type", vehicleType);
        if (massG !== null) form.append("mass_g", String(massG));
        const design = await api.uploadDesign(form, (fraction) =>
          set({ uploadProgress: fraction }),
        );
        await get().refreshList();
        await loadDesign(design);
        set({ uploading: false, uploadProgress: null });
      } catch (err) {
        set({ uploading: false, uploadProgress: null, uploadError: errMsg(err) });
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

    setSpecField: (path, value) => {
      const next = applySpecField(get().spec, path, value);
      set({ spec: next });
      scheduleAnalysis();
      scheduleSpecSave();
    },

    setMaterialName: (name) => {
      set({ materialName: name });
      scheduleAnalysis();
    },

    // Live wind controls: pure client-side state, no analysis refetch.
    setWindSpeedMs: (value) => {
      set({ windSpeedMs: Math.max(0, value) });
    },

    setWindDirDeg: (value) => {
      // Normalise into 0..360 so the compass wraps cleanly.
      const deg = ((value % 360) + 360) % 360;
      set({ windDirDeg: deg });
    },

    // One-shot fetch of the configured LLM backend, cached for the session.
    // Idempotent: a module-level guard dedupes overlapping calls, and it never
    // sets an error status (the advisor badge simply stays hidden on failure).
    loadProviders: async () => {
      if (providersRequested || get().providers !== null) return;
      providersRequested = true;
      try {
        const providers = await api.getProviders();
        set((s) => ({
          providers,
          // Default the picker to whatever the server resolves, once.
          selectedProvider: s.selectedProvider ?? providers.resolved,
        }));
      } catch {
        // Allow a later design load to retry; leave the badge unrendered.
        providersRequested = false;
      }
    },

    // POST the current design to the advice endpoint. A currentId snapshot
    // guards against a slow response from a previous design landing after the
    // user has switched away.
    requestAdvice: async () => {
      const { vehicleType, params, spec, currentId } = get();
      if (!vehicleType || !params) return;
      set({ adviceLoading: true, adviceError: null });
      try {
        const advice = await api.getAdvice(vehicleType, params, spec, get().selectedProvider);
        if (get().currentId !== currentId) return;
        set({ advice, adviceLoading: false });
      } catch (err) {
        if (get().currentId !== currentId) return;
        set({ adviceError: errMsg(err), adviceLoading: false });
      }
    },

    setSelectedProvider: (name) => set({ selectedProvider: name }),

    // Retry after a failed analysis: clears the error and recomputes.
    reanalyze: () => {
      set({ status: "ready", error: null });
      scheduleAnalysis();
    },

    deleteCurrent: async () => {
      const { currentId } = get();
      if (currentId === null) return;
      set({ status: "loading" });
      try {
        await api.deleteDesign(currentId);
        windInitialized = false;
        set({
          currentId: null,
          vehicleType: null,
          name: "",
          params: null,
          spec: defaultSpec(),
          analysis: null,
          analyzing: false,
          materialName: null,
          status: "idle",
          windSpeedMs: 0,
          windDirDeg: 0,
          advice: null,
          adviceLoading: false,
          adviceError: null,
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

// Dev-only handle so the screenshot runner can pose transient states.
if (import.meta.env.DEV && typeof window !== "undefined") {
  (window as unknown as { __kingen?: typeof useDesignStore }).__kingen = useDesignStore;
}
