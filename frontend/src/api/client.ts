// Typed API client. All calls use same-origin `/api/...` URLs so the same build
// works behind the nginx proxy (prod) and the Vite dev proxy (dev).

import type {
  Design,
  DesignParams,
  DesignSummary,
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
  getDesign: (id: number) => get<Design>(`/designs/${id}`),
  updateDesign: (id: number, body: UpdateDesignBody) =>
    patch<Design>(`/designs/${id}`, body),
  deleteDesign: (id: number) => del(`/designs/${id}`),

  recommend: (vehicle_type: VehicleType, spec: Record<string, unknown> = {}) =>
    post<DesignParams>("/recommend", { vehicle_type, spec }),

  weightBalance: (vehicle_type: VehicleType, params: DesignParams) =>
    post<WeightBalance>("/analysis/weight-balance", { vehicle_type, params }),

  exportUrl: (id: number, fmt: "stl" | "3mf") =>
    `${BASE}/designs/${id}/export?fmt=${fmt}`,
};
