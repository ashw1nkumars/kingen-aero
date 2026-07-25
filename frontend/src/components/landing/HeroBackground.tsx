// Purely decorative hero backdrop: a slow drifting grid, a drifting accent glow
// and a set of concentric orbital rings. Everything animates with transform and
// opacity only (GPU-cheap) and is paused under prefers-reduced-motion via CSS.

export function HeroBackground() {
  return (
    <div className="hero-bg" aria-hidden>
      <div className="hero-grid" />
      <div className="hero-glow" />
      <div className="hero-rings">
        <span className="ring ring-1" />
        <span className="ring ring-2" />
        <span className="ring ring-3" />
      </div>
    </div>
  );
}
