import { useCallback, useEffect, useState } from "react";

import { api } from "./api/client";
import { InstrumentBar } from "./components/InstrumentBar";
import type { ApiState } from "./components/InstrumentBar";
import { Editor } from "./pages/Editor";

export default function App() {
  const [state, setState] = useState<ApiState>({ kind: "pending" });

  const check = useCallback(() => {
    setState({ kind: "pending" });
    return api
      .health()
      .then((h) => setState({ kind: "ok", version: h.version }))
      .catch((err: unknown) =>
        setState({
          kind: "error",
          message: err instanceof Error ? err.message : "unreachable",
        }),
      );
  }, []);

  useEffect(() => {
    void check();
  }, [check]);

  return (
    <div className="editor-shell">
      <InstrumentBar api={state} />
      <Editor onRetry={check} />
    </div>
  );
}
