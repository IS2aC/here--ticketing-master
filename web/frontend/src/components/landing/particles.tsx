"use client";

import { useEffect, useRef } from "react";

// Décor du panneau noir de l'accueil : des points rouges et blancs qui dérivent le long de spirales.
export function Particles() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return undefined;
    const ctx = cv.getContext("2d");
    if (!ctx) return undefined;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let w = 0;
    let h = 0;
    let raf = 0;
    let seed = 7;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    type Dot = { free: boolean; x: number; y: number; t: number; a: number; f: number; ph: number; j: number; r: number; tw: number; red: boolean };
    const dots: Dot[] = [];
    for (let s = 0; s < 7; s++) {
      const a = rnd() * Math.PI * 2;
      const f = 1 + rnd() * 2;
      const ph = rnd() * 6;
      for (let i = 0; i < 90; i++) {
        dots.push({ free: false, x: 0, y: 0, t: i / 90, a, f, ph, j: (rnd() - 0.5) * 0.05, r: rnd() < 0.12 ? 2.2 + rnd() * 2 : 0.6 + rnd() * 1.2, tw: rnd() * 6, red: rnd() < 0.55 });
      }
    }
    for (let i = 0; i < 160; i++) {
      dots.push({ free: true, x: rnd(), y: rnd(), t: 0, a: 0, f: 0, ph: 0, j: 0, r: 0.6 + rnd() * 1.4, tw: rnd() * 6, red: rnd() < 0.3 });
    }

    const resize = () => {
      const d = Math.min(2, window.devicePixelRatio || 1);
      w = cv.clientWidth;
      h = cv.clientHeight;
      cv.width = Math.max(1, w * d);
      cv.height = Math.max(1, h * d);
      ctx.setTransform(d, 0, 0, d, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const draw = (time: number) => {
      const tt = still ? 0 : time / 1000;
      ctx.clearRect(0, 0, w, h);
      for (const p of dots) {
        let x: number;
        let y: number;
        if (p.free) {
          x = p.x * w;
          y = p.y * h + Math.sin(tt * 0.3 + p.tw) * 4;
        } else {
          const ang = p.a + p.t * Math.PI * p.f + Math.sin(tt * 0.15 + p.ph) * 0.25;
          const rad = 0.18 + p.t * 0.42 + p.j;
          x = w * (0.5 + Math.cos(ang) * rad * 1.1);
          y = h * (0.45 + Math.sin(ang) * rad);
        }
        const alpha = 0.4 + 0.55 * Math.abs(Math.sin(tt * 0.8 + p.tw));
        ctx.beginPath();
        ctx.fillStyle = p.red ? `rgba(255, 77, 61, ${alpha.toFixed(2)})` : `rgba(255, 255, 255, ${(alpha * 0.7).toFixed(2)})`;
        ctx.arc(x, y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (!still) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" />;
}
