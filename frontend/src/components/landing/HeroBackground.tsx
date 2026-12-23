// Decorative hero backdrop: a slow drifting teal grid, a faint glow and three
// orbital rings. Everything animates with transform and opacity only and stops
// under prefers-reduced-motion.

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
