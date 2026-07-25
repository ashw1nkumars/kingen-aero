// Typed API client. All calls use same-origin `/api/...` URLs so the same build
// works behind the nginx proxy (prod) and the Vite dev proxy (dev).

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

export const api = {
  health: () => get<Health>("/health"),
};
