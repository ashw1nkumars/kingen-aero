// Pure helpers behind the instrument bar: they turn an analysis payload into
// gauge fractions (0..1) and tones. No React, no DOM, so they are easy to check.

import type { Geometry, Stability, VehicleType, WindEnvelope } from "../schemas/types";

export type Tone = "stable" | "marginal" | "unstable";

// Rough "full scale" per vehicle class for the mass arc. A readout, not a limit.
export const MASS_SCALE_G: Record<VehicleType, number> = {
  plane: 3000,
  drone: 1500,
  rocket: 2000,
};

export function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

export function stabilityTone(st: Stability): Tone {
  if (st.ok) return "stable";
  const label = st.label.toLowerCase();
  if (label.includes("marginal")) return "marginal";
  if (label.includes("stable") && !label.includes("unstable")) return "stable";
  return "unstable";
}

// Up to two numbers in the target string ("5 to 15 %") form the good band.
export function parseBand(target: string): { lo: number; hi: number } | null {
  const matches = target.match(/-?\d+(?:\.\d+)?/g);
  if (!matches || matches.length < 2) return null;
  const a = Number(matches[0]);
  const b = Number(matches[1]);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return { lo: Math.min(a, b), hi: Math.max(a, b) };
}

export interface StabilityScale {
  lo: number;
  hi: number;
  // Good band as fractions of the scale, or null when the target has none.
  band: { from: number; to: number } | null;
  fraction: number;
}

export function stabilityScale(st: Stability): StabilityScale {
  const band = parseBand(st.target);
  let lo: number;
  let hi: number;
  if (band) {
    const pad = Math.max((band.hi - band.lo) * 0.75, Math.abs(band.hi) * 0.2, 1);
    lo = Math.min(band.lo - pad, st.value);
    hi = Math.max(band.hi + pad, st.value);
  } else {
    const span = Math.max(Math.abs(st.value) * 1.5, 1);
    lo = Math.min(0, st.value - span * 0.2);
    hi = Math.max(st.value + span * 0.2, span);
  }
  const range = hi - lo || 1;
  return {
    lo,
    hi,
    band: band ? { from: clamp01((band.lo - lo) / range), to: clamp01((band.hi - lo) / range) } : null,
    fraction: clamp01((st.value - lo) / range),
  };
}

export function stabilityUnit(metric: string): string {
  if (metric.includes("pct")) return "%";
  if (metric.includes("caliber")) return "cal";
  if (metric.endsWith("_mm")) return "mm";
  return "";
}

export function stabilityName(metric: string): string {
  if (metric.includes("static_margin")) return "Static margin";
  if (metric.includes("caliber")) return "Stability caliber";
  if (metric.includes("cg_offset")) return "CG offset";
  return metric.replace(/_/g, " ");
}

export function stabilityLabel(metric: string): string {
  if (metric.includes("static_margin")) return "margin";
  if (metric.includes("caliber")) return "caliber";
  if (metric.includes("cg_offset")) return "offset";
  return "stability";
}

export function massFraction(massG: number, type: VehicleType): number {
  return clamp01(massG / MASS_SCALE_G[type]);
}

// Station range (design x axis, mm) the CG can sit in, for the CG arc.
export function stationRange(geometry: Geometry, bbox: number[] | null): [number, number] {
  if (bbox && bbox.length >= 6) return [bbox[0], bbox[3]];
  if (bbox && bbox.length >= 3) return [-bbox[0] / 2, bbox[0] / 2];
  switch (geometry.kind) {
    case "plane":
      return [0, geometry.fuselage_length_mm];
    case "rocket":
      return [0, geometry.nose_length_mm + geometry.body_length_mm];
    case "drone": {
      const half = Math.max(geometry.body_length_mm, 1) / 2;
      return [-half, half];
    }
  }
}

export function cgFraction(cgX: number, range: [number, number]): number {
  const span = range[1] - range[0] || 1;
  return clamp01((cgX - range[0]) / span);
}

export const MS_TO_KMH = 3.6;

// Recommended wind as a share of the marginal limit.
export function windFraction(env: WindEnvelope | null): number {
  if (!env || env.marginal_max_wind_ms <= 0) return 0;
  return clamp01(env.recommended_max_wind_ms / env.marginal_max_wind_ms);
}
