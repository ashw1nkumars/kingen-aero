// LLM design advisor. The model picker is a compact dropdown in the module
// header (`ModelPicker`); the body asks the backend for qualitative feedback.
// While the model answers a 20 px thinking orb and the word "thinking" show;
// the answer is plain text in the sans face with any numbers it cites in mono.
//
// `feedback` and `explanation` come from the backend as plain text. They are
// rendered as text (never HTML) so line breaks survive without an injection
// surface.

import { Fragment } from "react";

import { useDesignStore } from "../store/design";
import { StatusIcon } from "./StatusIcon";
import { ThinkingOrb } from "./ThinkingOrb";

const NUMBER_RE =
  /(\d+(?:\.\d+)?(?:\s?(?:%|percent\b|g\/dm2\b|mm\b|m\/s\b|km\/h\b|min\b|cal\b|g\b))?)/g;

// Wrap every figure (with its unit) in a mono span; text stays plain text.
export function withMonoNumbers(text: string) {
  return text.split(NUMBER_RE).map((part, i) =>
    i % 2 === 1 ? (
      <span className="num" key={i}>
        {part}
      </span>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  );
}

export function ModelPicker() {
  const providers = useDesignStore((s) => s.providers);
  const selectedProvider = useDesignStore((s) => s.selectedProvider);
  const setSelectedProvider = useDesignStore((s) => s.setSelectedProvider);
  const resolved = providers?.resolved ?? null;
  const choices = providers ? Object.keys(providers.available).filter((k) => providers.available[k]) : [];
  if (choices.length === 0) return null;
  return (
    <select
      className="select compact picker"
      aria-label="Advisor model"
      value={selectedProvider ?? resolved ?? ""}
      onChange={(e) => setSelectedProvider(e.target.value)}
    >
      {choices.map((k) => (
        <option key={k} value={k} title={providers?.models?.[k]}>
          {k}
        </option>
      ))}
    </select>
  );
}

export function AdvisorCard() {
  const providers = useDesignStore((s) => s.providers);
  const advice = useDesignStore((s) => s.advice);
  const adviceLoading = useDesignStore((s) => s.adviceLoading);
  const adviceError = useDesignStore((s) => s.adviceError);
  const requestAdvice = useDesignStore((s) => s.requestAdvice);
  const selectedProvider = useDesignStore((s) => s.selectedProvider);

  const isMock = (selectedProvider ?? providers?.resolved) === "mock";

  return (
    <div className="advisor">
      {isMock && <p className="note">offline mock. Pick a configured model above for live advice.</p>}

      <div className="advisor-actions">
        <button type="button" className="btn" onClick={() => void requestAdvice()} disabled={adviceLoading}>
          {advice ? "Refresh advice" : "Get advice"}
        </button>
        {adviceLoading && (
          <span className="thinking" role="status">
            <ThinkingOrb />
            thinking
          </span>
        )}
      </div>

      {adviceError && (
        <p className="field-error" role="alert">
          <StatusIcon tone="unstable" />
          <span>Advice failed: {adviceError}</span>
        </p>
      )}

      {advice && !adviceLoading && (
        <div className="advisor-body">
          <p className="prose">{withMonoNumbers(advice.feedback)}</p>
          {advice.explanation && (
            <>
              <p className="group-label">Why</p>
              <p className="prose muted">{withMonoNumbers(advice.explanation)}</p>
            </>
          )}
          <span className="provenance">via {advice.provider}</span>
        </div>
      )}
    </div>
  );
}
