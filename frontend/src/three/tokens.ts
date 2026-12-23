// Reads design tokens (CSS custom properties) for use in three.js materials, so
// the 3D scene shares one palette with the rest of the UI. Call at render time,
// after the stylesheet has loaded.

export function tok(name: string): string {
  if (typeof document === "undefined") return "black";
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || "black";
}
