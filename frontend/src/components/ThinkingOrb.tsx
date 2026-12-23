// The advisor's "thinking" mark: a 20 px canvas, dots orbiting inside a circle.
// Canvas 2D, capped at 60 fps (rAF), paused while the tab is hidden, and a still
// frame under prefers-reduced-motion.

import { useEffect, useRef } from "react";

const DOTS = [
  { r: 0.62, speed: 1.6, phase: 0, size: 1.5 },
  { r: 0.42, speed: -2.3, phase: 2.1, size: 1.3 },
  { r: 0.62, speed: 1.6, phase: 3.14, size: 1.1 },
  { r: 0.24, speed: 3.1, phase: 4.2, size: 1.2 },
];

function cssVar(el: HTMLElement, name: string): string {
  return getComputedStyle(el).getPropertyValue(name).trim() || "currentColor";
}

export function ThinkingOrb({ size = 20, still = false }: { size?: number; still?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);
    const accent = cssVar(canvas, "--accent");
    const line = cssVar(canvas, "--accent-line");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const draw = (t: number) => {
      ctx.clearRect(0, 0, size, size);
      const c = size / 2;
      const R = c - 1;
      ctx.beginPath();
      ctx.arc(c, c, R, 0, Math.PI * 2);
      ctx.strokeStyle = line;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = accent;
      for (const d of DOTS) {
        const a = d.phase + t * d.speed;
        ctx.beginPath();
        ctx.arc(c + Math.cos(a) * d.r * R, c + Math.sin(a) * d.r * R, d.size, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    if (reduce || still) {
      draw(0.6);
      return;
    }
    let raf = 0;
    let last = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (document.visibilityState === "hidden") return;
      if (now - last < 1000 / 60) return;
      last = now;
      draw(now / 1000);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [size, still]);

  return (
    <canvas
      ref={ref}
      className="orb"
      style={{ width: size, height: size }}
      aria-hidden="true"
    />
  );
}
