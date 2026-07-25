import { useEffect, useState } from "react";

import { api, type Health } from "./api/client";

type ApiState =
  | { kind: "pending" }
  | { kind: "ok"; health: Health }
  | { kind: "error"; message: string };

const MILESTONES: { num: string; title: string; body: string }[] = [
  { num: "M1", title: "Design & MVP", body: "Spec input, weight & balance, 3D viewer, print-ready STL export." },
  { num: "M2", title: "Analysis", body: "Aerodynamics, material & print-setting recommendations, cost estimate." },
  { num: "M3", title: "Simulation", body: "Live parameter tweaking and a numeric wind operating-envelope." },
  { num: "M4", title: "Self-hosting", body: "Bring-your-own LLM providers, one-command Docker Compose." },
];

export default function App() {
  const [state, setState] = useState<ApiState>({ kind: "pending" });

  useEffect(() => {
    let alive = true;
    api
      .health()
      .then((health) => alive && setState({ kind: "ok", health }))
      .catch((err: unknown) =>
        alive && setState({ kind: "error", message: err instanceof Error ? err.message : "unreachable" }),
      );
    return () => {
      alive = false;
    };
  }, []);

  return (
    <>
      <header className="topbar">
        <div className="brand">
          <img className="mark" src="/favicon.svg" alt="" />
          Kingen Aero
        </div>
        <span className="eyebrow">design → analyze → simulate → export</span>
      </header>

      <main className="shell">
        <section className="hero">
          <span className="eyebrow">Design-to-flight toolkit</span>
          <h1>
            Design smarter. <span className="accent">Waste less filament.</span>
          </h1>
          <p className="lede">
            Design, analyze and simulate custom parts for drones, model rockets and RC planes -
            then export a print-ready file. Close the feedback loop on weight, balance and
            aerodynamics <em>before</em> you print.
          </p>
          <div style={{ marginTop: 32 }}>
            <ApiStatus state={state} />
          </div>
        </section>

        <div className="grid">
          {MILESTONES.map((m) => (
            <article className="tile" key={m.num}>
              <span className="num">{m.num}</span>
              <h3>{m.title}</h3>
              <p>{m.body}</p>
            </article>
          ))}
        </div>

        <footer>
          Kingen Aero · MIT · self-hostable · single-user v1 (accounts &amp; community in v2)
        </footer>
      </main>
    </>
  );
}

function ApiStatus({ state }: { state: ApiState }) {
  if (state.kind === "pending") {
    return (
      <span className="pill">
        <span className="dot pending" /> connecting to API…
      </span>
    );
  }
  if (state.kind === "error") {
    return (
      <span className="pill">
        <span className="dot bad" /> API unreachable - is the backend running?
      </span>
    );
  }
  return (
    <span className="pill">
      <span className="dot ok" /> API online · {state.health.service} v{state.health.version}
    </span>
  );
}
