// Landing page: nav, hero with the demo in a hairline frame, a four-step strip
// and a bento grid of the main capabilities. Copy never moves; reveals fade in.

import { MotionConfig } from "framer-motion";
import { Link } from "react-router-dom";

import { AnimatedText } from "../components/landing/AnimatedText";
import { HeroBackground } from "../components/landing/HeroBackground";
import { Reveal } from "../components/landing/Reveal";
import { AdvisorArt, EditorArt, ExportArt, GaugeArt, MaterialsArt, WindArt } from "../components/landing/Tiles";

const REPO_URL = "https://github.com/ashw1nkumars/kingen-aero";

const STEPS = [
  { label: "design", desc: "Shape the airframe from parametric primitives in a live 3D editor." },
  { label: "analyze", desc: "Weight, balance and aerodynamics update the moment geometry changes." },
  { label: "simulate", desc: "Sweep a wind envelope to find where the design stays controllable." },
  { label: "export", desc: "Drop a print-ready STL or 3MF straight into your slicer." },
];

function GithubIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5.75 14v-2.2a2.1 2.1 0 0 1 .6-1.6c-2-.2-3.6-1-3.6-4A3 3 0 0 1 3.5 4a2.9 2.9 0 0 1 .1-2.1s.7-.2 2.2.8a7.6 7.6 0 0 1 4.4 0c1.5-1 2.2-.8 2.2-.8A2.9 2.9 0 0 1 12.5 4a3 3 0 0 1 .8 2.2c0 3-1.7 3.8-3.6 4a2.1 2.1 0 0 1 .6 1.6V14" />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 8h10M9 4l4 4-4 4" />
    </svg>
  );
}

export function Landing() {
  return (
    <MotionConfig reducedMotion="user">
      <div className="landing">
        <nav className="l-nav" aria-label="Primary">
          <div className="l-wrap l-nav-inner">
            <Link to="/" className="l-brand">
              <img className="mark" src="/favicon.svg" alt="" />
              Kingen Aero
            </Link>
            <div className="l-nav-links">
              <Link to="/editor">Editor</Link>
              <a href={REPO_URL} target="_blank" rel="noreferrer noopener">
                GitHub
              </a>
            </div>
          </div>
        </nav>

        <header className="l-hero">
          <HeroBackground />
          <div className="l-wrap l-hero-inner">
            <span className="l-eyebrow">design / analyze / simulate / export</span>
            <h1 className="l-title">
              <AnimatedText text="Design smarter." delay={0.1} />
              <br />
              <AnimatedText text="Waste less filament." className="dim" delay={0.45} />
            </h1>
            <p className="l-lede">
              A self-hostable web app to design, analyze and simulate print-ready parts for drones, model rockets and RC
              planes. See weight, balance and aerodynamics update in real time before you commit a gram of filament.
            </p>
            <div className="l-cta">
              <Link to="/editor" className="l-btn primary">
                Open the editor
                <ArrowIcon />
              </Link>
              <a href={REPO_URL} target="_blank" rel="noreferrer noopener" className="l-link">
                <GithubIcon />
                GitHub
              </a>
            </div>
          </div>
        </header>

        <section className="l-section" id="demo">
          <div className="l-wrap">
            <Reveal className="l-frame">
              <video className="l-video" controls preload="none" poster="/demo-poster.jpg">
                <source src="/demo.mp4" type="video/mp4" />
              </video>
              <p className="l-caption">
                <span>fig. 01</span>
                one pass end to end: sketch the airframe, read the analysis, sweep the wind envelope, export to STL
              </p>
            </Reveal>
          </div>
        </section>

        <section className="l-section tight" aria-label="How it works">
          <div className="l-wrap">
            <Reveal>
              <ol className="l-steps">
                {STEPS.map((s, i) => (
                  <li key={s.label}>
                    <span className="l-step-index">{String(i + 1).padStart(2, "0")}</span>
                    <span className="l-step-label">{s.label}</span>
                    <p>{s.desc}</p>
                  </li>
                ))}
              </ol>
            </Reveal>
          </div>
        </section>

        <section className="l-section" aria-labelledby="cap-title">
          <div className="l-wrap">
            <Reveal className="l-head">
              <span className="l-eyebrow">capabilities</span>
              <h2 id="cap-title">Everything the workshop needs, nothing it does not</h2>
            </Reveal>
            <Reveal className="bento">
              <article className="tile t-editor">
                <span className="tile-label">3d editor</span>
                <p>A three.js workspace where every geometry tweak redraws the part, with live dimension lines.</p>
                <EditorArt />
              </article>
              <article className="tile t-aero">
                <span className="tile-label">aerodynamics</span>
                <p>Real weight, balance and lift math you can inspect. No black-box scoring.</p>
                <GaugeArt />
              </article>
              <article className="tile t-wind">
                <span className="tile-label">wind envelope</span>
                <p>Sweep speed and heading to map where the design holds stable.</p>
                <WindArt />
              </article>
              <article className="tile t-mat">
                <span className="tile-label">materials</span>
                <p>Filament and slicer settings with a cost per part.</p>
                <MaterialsArt />
              </article>
              <article className="tile t-llm">
                <span className="tile-label">advisor</span>
                <p>Point it at your own model. Your key, your endpoint, and it runs fully self-hosted.</p>
                <AdvisorArt />
              </article>
              <article className="tile t-export">
                <span className="tile-label">export</span>
                <p>Watertight STL and 3MF that land cleanly in your slicer. Kingen Aero never slices and never talks to a printer.</p>
                <ExportArt />
              </article>
            </Reveal>
          </div>
        </section>

        <section className="l-cta-band">
          <div className="l-wrap">
            <Reveal className="l-cta-inner">
              <h2>Stop wasting filament.</h2>
              <Link to="/editor" className="l-btn primary">
                Open the editor
                <ArrowIcon />
              </Link>
            </Reveal>
          </div>
        </section>

        <footer className="l-footer">
          <div className="l-wrap l-footer-inner">
            <span>Kingen Aero</span>
            <span>MIT licensed / self-hostable</span>
            <a href={REPO_URL} target="_blank" rel="noreferrer noopener">
              GitHub
            </a>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
