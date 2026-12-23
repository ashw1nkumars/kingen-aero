// Status glyphs. Shape carries the meaning (circle-check, triangle, octagon-x)
// so a state is never conveyed by color alone. 1.5 px stroke, 16 px default.

import type { Tone } from "../lib/instruments";

export function StatusIcon({ tone, size = 16 }: { tone: Tone; size?: number }) {
  return (
    <svg
      className={`status-icon tone-${tone}`}
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {tone === "stable" && (
        <>
          <circle cx="8" cy="8" r="6.25" />
          <path d="M5.25 8.25 7.25 10.25 10.75 6" />
        </>
      )}
      {tone === "marginal" && (
        <>
          <path d="M8 2 14.25 13.25H1.75Z" />
          <path d="M8 6.5V9.5" />
          <path d="M8 11.5V11.6" />
        </>
      )}
      {tone === "unstable" && (
        <>
          <path d="M5.2 1.75h5.6L14.25 5.2v5.6L10.8 14.25H5.2L1.75 10.8V5.2Z" />
          <path d="M5.75 5.75 10.25 10.25M10.25 5.75 5.75 10.25" />
        </>
      )}
    </svg>
  );
}

export function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      className={`chevron${open ? " open" : ""}`}
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M6 4.25 9.75 8 6 11.75" />
    </svg>
  );
}
