// Marketing / showcase landing page. A single dark scrolling page: sticky nav,
// an animated hero, a demo screen, the design -> analyze -> simulate -> export
// loop, a capability grid, a closing call to action and a small footer. The
// editor itself remains the real product; this page just frames it.

import { motion, MotionConfig } from "framer-motion";
import type { Variants } from "framer-motion";
import { Link } from "react-router-dom";

import { AnimatedText } from "../components/landing/AnimatedText";
import { HeroBackground } from "../components/landing/HeroBackground";
import { Reveal } from "../components/landing/Reveal";

const REPO_URL = "https://github.com/ashw1nkumars/kingen-aero";
const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const listContainer: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.09, delayChildren: 0.04 } },
};

const listItem: Variants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } },
};

type Step = { label: string; desc: string };
const STEPS: Step[] = [
  {
    label: "design",
    desc: "Shape the airframe from parametric primitives in a live 3D editor.",
  },
  {
    label: "analyze",
    desc: "Read weight, balance and aerodynamics the moment geometry changes.",
  },
  {
    label: "simulate",
    desc: "Sweep a wind envelope to find where the design stays controllable.",
  },
  {
    label: "export",
    desc: "Drop a print-ready STL or 3MF straight into your slicer.",
  },
];

type Feature = { tag: string; title: string; desc: string };
const FEATURES: Feature[] = [
  {
    tag: "3D",
    title: "Interactive 3D editor",
    desc: "A three.js workspace where every geometry tweak redraws the part in real time.",
  },
  {
    tag: "AERO",
    title: "Analytical aerodynamics",
    desc: "Real weight, balance and lift math you can inspect. No black-box scoring.",
  },
  {
    tag: "WIND",
    title: "Wind operating envelope",
    desc: "Sweep wind speed and heading to map where the design holds stable.",
  },
  {
    tag: "MAT",
    title: "Material and print settings",
    desc: "Filament and slicer recommendations with an estimated cost per part.",
  },
  {
    tag: "STL",
    title: "Print-ready export",
    desc: "Watertight STL and 3MF output that lands cleanly in your slicer.",
  },
  {
    tag: "LLM",
    title: "Bring-your-own advisor",
    desc: "Point it at your own model for design feedback. Your key, your endpoint.",
  },
  {
    tag: "SELF",
    title: "Fully self-hostable",
    desc: "Docker plus a single command. No account and no cloud dependency.",
  },
];

export function Landing() {
  return (
    <MotionConfig reducedMotion="user">
      <nav className="landing-nav">
        <div className="landing-nav-inner">
          <Link to="/" className="brand brand-link">
            <img className="mark" src="/favicon.svg" alt="" />
            Kingen Aero
          </Link>
          <div className="landing-nav-links">
            <Link to="/editor">Editor</Link>
            <a href={REPO_URL} target="_blank" rel="noreferrer noopener">
              GitHub
            </a>
          </div>
        </div>
      </nav>

      <header className="landing-hero">
        <HeroBackground />
        <div className="shell landing-hero-inner">
          <motion.span
            className="eyebrow landing-eyebrow"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8 }}
          >
            design → analyze → simulate → export
          </motion.span>

          <h1 className="landing-hero-title">
            <AnimatedText text="Design smarter." delay={0.15} />
            <br />
            <AnimatedText
              text="Waste less filament."
              className="accent"
              delay={0.65}
            />
          </h1>

          <motion.p
            className="landing-lede"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 1.15, ease: EASE }}
          >
            A self-hostable web app to design, analyze and simulate print-ready
            parts for drones, model rockets and RC planes. See weight, balance
            and aerodynamics update in real time before you commit a gram of
            filament.
          </motion.p>

          <motion.div
            className="landing-cta-row"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 1.35, ease: EASE }}
          >
            <Link to="/editor" className="landing-btn primary">
              Launch the editor →
            </Link>
            <a
              href={REPO_URL}
              target="_blank"
              rel="noreferrer noopener"
              className="landing-btn ghost"
            >
              View on GitHub
            </a>
          </motion.div>
        </div>
      </header>

      <section id="demo" className="landing-section">
        <div className="shell">
          <Reveal className="section-head">
            <span className="label">demo</span>
            <h2>Watch a part come together</h2>
          </Reveal>
          <Reveal className="demo-frame" delay={0.08}>
            <div className="demo-screen">
              <div className="demo-chrome">
                <span className="demo-dot" />
                <span className="demo-dot" />
                <span className="demo-dot" />
                <span className="demo-chrome-label">
                  kingen-aero / demo.mp4
                </span>
              </div>
              <video
                className="demo-video"
                controls
                preload="none"
                poster="/demo-poster.jpg"
              >
                <source src="/demo.mp4" type="video/mp4" />
              </video>
            </div>
            <p className="demo-caption">
              One pass end to end: sketch the airframe, read the analysis, sweep
              the wind envelope and export to STL.
            </p>
          </Reveal>
        </div>
      </section>

      <section className="landing-section">
        <div className="shell">
          <Reveal className="section-head">
            <span className="label">how it works</span>
            <h2>Four steps, one continuous loop</h2>
          </Reveal>
          <motion.ol
            className="steps"
            variants={listContainer}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "0px 0px -70px 0px" }}
          >
            {STEPS.map((step, i) => (
              <motion.li className="step" key={step.label} variants={listItem}>
                <span className="step-index">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="step-label">{step.label}</span>
                <p className="step-desc">{step.desc}</p>
                {i < STEPS.length - 1 ? (
                  <span className="step-arrow" aria-hidden>
                    →
                  </span>
                ) : null}
              </motion.li>
            ))}
          </motion.ol>
        </div>
      </section>

      <section className="landing-section">
        <div className="shell">
          <Reveal className="section-head">
            <span className="label">capabilities</span>
            <h2>Everything the workshop needs, nothing it does not</h2>
          </Reveal>
          <motion.div
            className="feature-grid"
            variants={listContainer}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "0px 0px -60px 0px" }}
          >
            {FEATURES.map((feature) => (
              <motion.article
                className="feature-card"
                key={feature.title}
                variants={listItem}
              >
                <span className="feature-tag">{feature.tag}</span>
                <h3>{feature.title}</h3>
                <p>{feature.desc}</p>
              </motion.article>
            ))}
          </motion.div>
        </div>
      </section>

      <section className="landing-cta-band">
        <div className="shell">
          <Reveal className="cta-inner">
            <h2>Ready to stop wasting filament?</h2>
            <p>
              Open the editor and have a print-ready, aerodynamically sane part
              in minutes.
            </p>
            <Link to="/editor" className="landing-btn primary">
              Launch the editor →
            </Link>
          </Reveal>
        </div>
      </section>

      <footer className="landing-footer">
        <div className="shell landing-footer-inner">
          <span className="brand">Kingen Aero</span>
          <span className="footer-meta">
            <span>MIT licensed</span>
            <span>self-hostable</span>
          </span>
          <a href={REPO_URL} target="_blank" rel="noreferrer noopener">
            GitHub →
          </a>
        </div>
      </footer>
    </MotionConfig>
  );
}
