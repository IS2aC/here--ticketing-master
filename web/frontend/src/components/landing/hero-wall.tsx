"use client";

import { useEffect, useRef } from "react";

// Fond du panneau noir de l'accueil (mur de tuiles, voir tile-wall.ts). three.js n'est chargé qu'ici, après
// l'affichage de la page ; sans WebGL, la lueur rouge en CSS reste seule.
export function HeroWall() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const panel = canvas?.closest<HTMLElement>(".lp-hero-panel");
    if (!canvas || !panel) return undefined;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let disposed = false;
    let cleanup = () => {};

    (async () => {
      let wall: Awaited<ReturnType<typeof import("./tile-wall").createTileWall>>;
      try {
        const { createTileWall } = await import("./tile-wall");
        if (disposed) return;
        wall = createTileWall(canvas, { animate: !still });
      } catch {
        return;
      }
      const text = panel.querySelector<HTMLElement>(".lp-hero-panel-text");
      const box = canvas.parentElement as HTMLElement; // .lp-wall-box : canevas et lueur

      // Le panneau s'agrandit au défilement (ordinateur) : le canevas, lui, garde la taille finale du panneau
      // (la scène épinglée) et le panneau le découpe. Pendant le défilement, seul un déplacement est appliqué
      // (transform, sans travail WebGL) ; le mur n'est redessiné que si la scène change de taille.
      const stage = () => (window.innerWidth >= 1024 && panel.offsetParent instanceof HTMLElement ? panel.offsetParent : panel);
      let size = "";
      const measure = () => {
        const s = stage();
        const width = s.clientWidth;
        const height = s.clientHeight;
        if (`${width}x${height}` === size) return;
        size = `${width}x${height}`;
        box.style.width = `${width}px`;
        box.style.height = `${height}px`;
        // Lumière derrière le texte, à sa place une fois le panneau plein écran (bas gauche).
        const below = text ? panel.clientHeight - text.offsetTop - text.offsetHeight : 40;
        wall.setFrame({
          width,
          height,
          lightX: text ? text.offsetLeft + text.offsetWidth * 0.42 : width / 2,
          lightY: text ? height - below - text.offsetHeight / 2 : height / 2,
        });
      };
      let raf = 0;
      const follow = () => {
        raf = 0;
        const s = stage();
        const x = s === panel ? 0 : panel.offsetLeft;
        const y = s === panel ? 0 : panel.offsetTop;
        box.style.transform = `translate3d(${-x}px, ${-y}px, 0)`;
      };
      const onScroll = () => {
        if (!raf) raf = requestAnimationFrame(follow);
      };
      const onResize = () => {
        measure();
        follow();
      };
      measure();
      follow();

      const onMove = (e: PointerEvent) => {
        const box = canvas.getBoundingClientRect();
        const clip = panel.getBoundingClientRect(); // partie visible : celle du panneau
        const inside = e.clientX >= clip.left && e.clientX <= clip.right && e.clientY >= clip.top && e.clientY <= clip.bottom;
        wall.setPointer(
          inside ? { x: ((e.clientX - box.left) / box.width) * 2 - 1, y: -((e.clientY - box.top) / box.height) * 2 + 1 } : null,
        );
      };
      const onRelease = (e: PointerEvent) => {
        if (e.pointerType !== "mouse") wall.setPointer(null);
      };
      const onLeave = () => wall.setPointer(null);

      // L'onde part une fois, quand le texte du panneau apparaît (au défilement sur ordinateur, à l'écran sur mobile).
      let played = false;
      const check = () => {
        if (played) return;
        const t = Number(getComputedStyle(panel).getPropertyValue("--t")) || 0;
        const r = panel.getBoundingClientRect();
        const visible = r.top < window.innerHeight * 0.7 && r.bottom > 0;
        if (t > 0.6 && visible) {
          played = true;
          wall.playRipple();
        }
      };

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerdown", onMove);
      window.addEventListener("pointerup", onRelease);
      window.addEventListener("pointercancel", onRelease);
      document.documentElement.addEventListener("pointerleave", onLeave);
      window.addEventListener("scroll", check, { passive: true });
      window.addEventListener("scroll", onScroll, { passive: true });
      window.addEventListener("resize", onResize);
      cleanup = () => {
        cancelAnimationFrame(raf);
        window.removeEventListener("scroll", onScroll);
        window.removeEventListener("resize", onResize);
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerdown", onMove);
        window.removeEventListener("pointerup", onRelease);
        window.removeEventListener("pointercancel", onRelease);
        document.documentElement.removeEventListener("pointerleave", onLeave);
        window.removeEventListener("scroll", check);
        wall.dispose();
      };
      if (disposed) {
        cleanup();
        return;
      }

      await wall.warmUp();
      canvas.classList.add("is-ready");
      check();
    })();

    return () => {
      disposed = true;
      cleanup();
    };
  }, []);

  return (
    <div className="lp-wall-box" aria-hidden="true">
      <div className="lp-wall-glow" />
      <canvas ref={ref} className="lp-wall" />
    </div>
  );
}
