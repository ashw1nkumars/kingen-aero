// Typed API client. All calls use same-origin `/api/...` URLs so the same build
// works behind the nginx proxy (prod) and the Vite dev proxy (dev).

import type {
  Advice,
  AnalysisFull,
  Design,
  DesignParams,
  DesignSummary,
  MaterialOut,
  ProvidersInfo,
  SpecificationOut,
  SpecInput,
  VehicleType,
  WeightBalance,
} from "../schemas/types";

const BASE = "/api";

export interface Health {
  status: string;
  service: string;
  version: string;
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as T;
}

async function post<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as T;
}

async function patch<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as T;
}

async function put<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as T;
}

async function del(path: string): Promise<void> {
  const res = await fetch(`${BASE}${path}`, { method: "DELETE" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
}

export interface NewDesignBody {
  name: string;
  vehicle_type: VehicleType;
  params?: DesignParams;
}

export interface UpdateDesignBody {
  name?: string;
  params?: DesignParams;
  notes?: string;
}

export const api = {
  health: () => get<Health>("/health"),

  listDesigns: () => get<DesignSummary[]>("/designs"),
  createDesign: (body: NewDesignBody) => post<Design>("/designs", body),

  // Upload one or more mesh files (or a zip) and get back a Design whose
  // params.source === "upload". `form` must already carry the `files`, `name`,
  // `vehicle_type` and optional `mass_g` fields. We deliberately do NOT set a
  // Content-Type header so the browser writes the multipart boundary itself.
  uploadDesign: (
    form: FormData,
    onProgress?: (fraction: number) => void,
  ): Promise<Design> =>
    new Promise((resolve, reject) => {
      // XMLHttpRequest, not fetch: fetch cannot report upload progress.
      const xhr = new XMLHttpRequest();
      xhr.open("POST", `${BASE}/designs/upload`);
      xhr.responseType = "json";
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total);
      };
      xhr.onerror = () => reject(new Error("could not reach the API"));
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          onProgress?.(1);
          resolve(xhr.response as Design);
          return;
        }
        const detail = (xhr.response as { detail?: unknown } | null)?.detail;
        reject(
          new Error(
            typeof detail === "string" ? detail : `upload failed (HTTP ${xhr.status})`,
          ),
        );
      };
      xhr.send(form);
    }),

  // Binary glTF of the merged, decimated upload, centred at the origin in mm.
  modelUrl: (id: number): string => `${BASE}/designs/${id}/model.glb`,
  getDesign: (id: number) => get<Design>(`/designs/${id}`),
  updateDesign: (id: number, body: UpdateDesignBody) =>
    patch<Design>(`/designs/${id}`, body),
  deleteDesign: (id: number) => del(`/designs/${id}`),

  recommend: (vehicle_type: VehicleType, spec: Record<string, unknown> = {}) =>
    post<DesignParams>("/recommend", { vehicle_type, spec }),

  weightBalance: (vehicle_type: VehicleType, params: DesignParams) =>
    post<WeightBalance>("/analysis/weight-balance", { vehicle_type, params }),

  listMaterials: () => get<MaterialOut[]>("/materials"),

  analysisFull: (
    vehicle_type: VehicleType,
    params: DesignParams,
    spec: SpecInput,
    material_name?: string | null,
  ) =>
    post<AnalysisFull>("/analysis/full", {
      vehicle_type,
      params,
      spec,
      material_name: material_name ?? null,
    }),

  // M4: which LLM backend is configured (never returns keys). Cached once by
  // the store; safe to call before any design is open.
  getProviders: () => get<ProvidersInfo>("/providers"),

  // M4: qualitative LLM feedback on the current design. May take a few seconds
  // when a live provider is configured; deterministic offline mock by default.
  getAdvice: (
    vehicle_type: VehicleType,
    params: DesignParams,
    spec: SpecInput,
    provider?: string | null,
  ) => post<Advice>("/analysis/advice", { vehicle_type, params, spec, provider }),

  // Returns null when no specification is stored yet (backend 404).
  getSpecification: async (id: number): Promise<SpecificationOut | null> => {
    const res = await fetch(`${BASE}/designs/${id}/specification`);
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as SpecificationOut;
  },

  setSpecification: (id: number, spec: SpecInput) =>
    put<SpecificationOut>(`/designs/${id}/specification`, spec),

  exportUrl: (id: number, fmt: "stl" | "3mf") =>
    `${BASE}/designs/${id}/export?fmt=${fmt}`,
};
