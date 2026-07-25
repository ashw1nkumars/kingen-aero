// Reusable collapsible card. A full-width header button toggles the body open
// or closed; the header always shows the title on the left and an optional
// `summary` on the right, so a collapsed module still reads at a glance. The
// open/closed state persists per `id` in localStorage (namespaced
// `kingen.module.<id>`) so the user's layout is sticky across reloads.
//
// "Expand all" / "Collapse all" toolbars drive modules in bulk by group: call
// `setModuleGroupOpen(group, open)` and every mounted Module in that group
// updates (and persists) its state. The chevron reuses the SVG pattern from
// DesignSidebar so the collapse affordance is consistent across the editor.

import { useCallback, useEffect, useState } from "react";
import type { ReactNode } from "react";

export type ModuleTone = "default" | "ok" | "warn" | "bad";

interface ModuleProps {
  id: string;
  title: string;
  summary?: ReactNode;
  defaultOpen?: boolean;
  tone?: ModuleTone;
  // Namespace for bulk Expand all / Collapse all. Defaults to "analysis".
  group?: string;
  children: ReactNode;
}

const STORAGE_PREFIX = "kingen.module.";
const BULK_EVENT = "kingen:module-bulk";

interface BulkDetail {
  group: string;
  open: boolean;
}

function storageKey(id: string): string {
  return `${STORAGE_PREFIX}${id}`;
}

// SSR-safe read of the persisted open state; falls back to `defaultOpen` when
// nothing is stored (or localStorage is unavailable, e.g. private mode).
function readPersisted(id: string, defaultOpen: boolean): boolean {
  if (typeof window === "undefined") return defaultOpen;
  try {
    const raw = window.localStorage.getItem(storageKey(id));
    if (raw === "1") return true;
    if (raw === "0") return false;
  } catch {
    // Ignore: fall back to the default.
  }
  return defaultOpen;
}

function persist(id: string, open: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(storageKey(id), open ? "1" : "0");
  } catch {
    // Ignore persistence failures (quota, private mode).
  }
}

// Broadcast an open/closed command to every mounted Module in `group`.
export function setModuleGroupOpen(group: string, open: boolean): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<BulkDetail>(BULK_EVENT, { detail: { group, open } }),
  );
}

export function Module({
  id,
  title,
  summary,
  defaultOpen = false,
  tone = "default",
  group = "analysis",
  children,
}: ModuleProps) {
  // Lazy init from storage; the initial default is not persisted, so a
  // data-driven default (e.g. weaknesses open-if-any) still applies on a fresh
  // mount when the user has never expressed a preference.
  const [open, setOpen] = useState(() => readPersisted(id, defaultOpen));

  // Only user-initiated changes (toggle + bulk) are persisted.
  const applyOpen = useCallback(
    (next: boolean) => {
      setOpen(next);
      persist(id, next);
    },
    [id],
  );

  // Respond to Expand all / Collapse all broadcasts for this group.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onBulk = (e: Event) => {
      const detail = (e as CustomEvent<BulkDetail>).detail;
      if (!detail || detail.group !== group) return;
      applyOpen(detail.open);
    };
    window.addEventListener(BULK_EVENT, onBulk);
    return () => window.removeEventListener(BULK_EVENT, onBulk);
  }, [group, applyOpen]);

  const hasSummary = summary !== undefined && summary !== null && summary !== false;

  return (
    <section className={`module module-tone-${tone}${open ? " open" : ""}`}>
      <button
        type="button"
        className="module-head"
        aria-expanded={open}
        onClick={() => applyOpen(!open)}
      >
        <span className="module-title">{title}</span>
        <span className="module-right">
          {hasSummary && <span className="module-summary">{summary}</span>}
          <svg
            className={`chevron${open ? " open" : ""}`}
            width="12"
            height="12"
            viewBox="0 0 12 12"
            aria-hidden="true"
          >
            <path
              d="M3 4.5 L6 7.5 L9 4.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      </button>
      {open && <div className="module-body">{children}</div>}
    </section>
  );
}
