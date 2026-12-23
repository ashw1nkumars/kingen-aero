// Collapsible rail module: one 32 px header row (chevron, mono caps title, key
// value at the right) and a body on a two-column grid. Open state persists per
// `id` in localStorage; "Expand all / Collapse all" drive a whole group via
// `setModuleGroupOpen`. The header can carry an extra control (for example the
// advisor's model picker) that sits beside, not inside, the toggle button.

import { useCallback, useEffect, useState } from "react";
import type { ReactNode } from "react";

import { Chevron } from "./StatusIcon";

export type ModuleTone = "default" | "stable" | "marginal" | "unstable";

interface ModuleProps {
  id: string;
  title: string;
  summary?: ReactNode;
  // Extra header control rendered between the title and the summary.
  headerExtra?: ReactNode;
  defaultOpen?: boolean;
  tone?: ModuleTone;
  group?: string;
  children: ReactNode;
}

const STORAGE_PREFIX = "kingen.module.";
const BULK_EVENT = "kingen:module-bulk";

interface BulkDetail {
  group: string;
  open: boolean;
}

function readPersisted(id: string, defaultOpen: boolean): boolean {
  if (typeof window === "undefined") return defaultOpen;
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${id}`);
    if (raw === "1") return true;
    if (raw === "0") return false;
  } catch {
    // localStorage unavailable (private mode): use the default.
  }
  return defaultOpen;
}

function persist(id: string, open: boolean): void {
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${id}`, open ? "1" : "0");
  } catch {
    // Ignore quota / private mode failures.
  }
}

export function setModuleGroupOpen(group: string, open: boolean): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<BulkDetail>(BULK_EVENT, { detail: { group, open } }));
}

export function Module({
  id,
  title,
  summary,
  headerExtra,
  defaultOpen = false,
  tone = "default",
  group = "analysis",
  children,
}: ModuleProps) {
  const [open, setOpen] = useState(() => readPersisted(id, defaultOpen));

  const applyOpen = useCallback(
    (next: boolean) => {
      setOpen(next);
      persist(id, next);
    },
    [id],
  );

  useEffect(() => {
    const onBulk = (e: Event) => {
      const detail = (e as CustomEvent<BulkDetail>).detail;
      if (detail && detail.group === group) applyOpen(detail.open);
    };
    window.addEventListener(BULK_EVENT, onBulk);
    return () => window.removeEventListener(BULK_EVENT, onBulk);
  }, [group, applyOpen]);

  const hasSummary = summary !== undefined && summary !== null && summary !== false;
  const bodyId = `module-body-${id}`;

  return (
    <section className={`module tone-${tone}${open ? " open" : ""}`}>
      <div className="module-head">
        <button
          type="button"
          className="module-toggle"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => applyOpen(!open)}
        >
          <Chevron open={open} />
          <span className="module-title">{title}</span>
        </button>
        {headerExtra}
        {hasSummary && <span className="module-summary">{summary}</span>}
      </div>
      {open && (
        <div className="module-body" id={bodyId}>
          {children}
        </div>
      )}
    </section>
  );
}
