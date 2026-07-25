import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { api, type Health } from "./api/client";
import { Editor } from "./pages/Editor";

type ApiState =
  | { kind: "pending" }
  | { kind: "ok"; health: Health }
  | { kind: "error"; message: string };

export default function App() {
  const [state, setState] = useState<ApiState>({ kind: "pending" });

  useEffect(() => {
    let alive = true;
    api
      .health()
      .then((health) => alive && setState({ kind: "ok", health }))
      .catch(
        (err: unknown) =>
          alive &&
          setState({
            kind: "error",
            message: err instanceof Error ? err.message : "unreachable",
          }),
      );
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="editor-shell">
      <header className="app-topbar">
        <Link to="/" className="brand brand-link">
          <img className="mark" src="/favicon.svg" alt="" />
          Kingen Aero
          <span className="eyebrow topbar-eyebrow">
            design → analyze → simulate → export
          </span>
        </Link>
        <ApiStatus state={state} />
      </header>

      <Editor />
    </div>
  );
}

function ApiStatus({ state }: { state: ApiState }) {
  if (state.kind === "pending") {
    return (
      <span className="pill">
        <span className="dot pending" /> connecting to API
      </span>
    );
  }
  if (state.kind === "error") {
    return (
      <span className="pill">
        <span className="dot bad" /> API unreachable
      </span>
    );
  }
  return (
    <span className="pill">
      <span className="dot ok" /> {state.health.service} v{state.health.version}
    </span>
  );
}
