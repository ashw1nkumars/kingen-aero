// M4 LLM design-advisor card. Sits at the top of the right analysis rail and
// asks the backend advice endpoint for qualitative feedback on the current
// design. A small monospace badge shows which provider resolved; by default
// that is the deterministic offline mock, with a note nudging the user to
// configure a live provider.
//
// `feedback` and `explanation` are plain text from the backend. They are
// rendered as text (never HTML) with "white-space: pre-wrap" so line breaks
// survive without opening an injection surface.

import { useDesignStore } from "../store/design";

export function AdvisorCard() {
  const providers = useDesignStore((s) => s.providers);
  const advice = useDesignStore((s) => s.advice);
  const adviceLoading = useDesignStore((s) => s.adviceLoading);
  const adviceError = useDesignStore((s) => s.adviceError);
  const requestAdvice = useDesignStore((s) => s.requestAdvice);
  const selectedProvider = useDesignStore((s) => s.selectedProvider);
  const setSelectedProvider = useDesignStore((s) => s.setSelectedProvider);

  const resolved = providers?.resolved ?? null;
  const choices = providers ? Object.keys(providers.available).filter((k) => providers.available[k]) : [];
  const isMock = (selectedProvider ?? resolved) === "mock";

  return (
    <div className="analysis-section advisor">
      <div className="advisor-head">
        <span className="section-label">Design advisor</span>
        {resolved && <span className="advisor-badge">{selectedProvider ?? resolved}</span>}
      </div>

      {choices.length > 0 && (
        <label className="advisor-model">
          <span className="mini-label">Model</span>
          <select
            className="select-input"
            value={selectedProvider ?? resolved ?? ""}
            onChange={(e) => setSelectedProvider(e.target.value)}
          >
            {choices.map((k) => (
              <option key={k} value={k}>
                {k}
                {providers?.models?.[k] ? ` (${providers.models[k]})` : ""}
              </option>
            ))}
          </select>
        </label>
      )}

      {isMock && (
        <p className="advisor-note">
          offline mock - pick a configured provider above for live advice
        </p>
      )}

      <button
        type="button"
        className="btn advisor-btn"
        onClick={() => void requestAdvice()}
        disabled={adviceLoading}
      >
        {adviceLoading ? (
          <>
            <span className="advisor-spinner" aria-hidden="true" />
            Thinking...
          </>
        ) : advice ? (
          "Refresh advice"
        ) : (
          "Get advice"
        )}
      </button>

      {adviceError && (
        <p className="advisor-error">Advice failed: {adviceError}</p>
      )}

      {advice && !adviceLoading && (
        <div className="advisor-body">
          <p className="advisor-text">{advice.feedback}</p>
          {advice.explanation && (
            <>
              <span className="advisor-sublabel">Why</span>
              <p className="advisor-text muted">{advice.explanation}</p>
            </>
          )}
          <span className="advisor-provenance">via {advice.provider}</span>
        </div>
      )}
    </div>
  );
}
