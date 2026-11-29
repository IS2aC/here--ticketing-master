"use client";

import { useEffect } from "react";

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// Tous les effets liés au défilement de la landing, dans une seule boucle d'animation.
export function LandingEffects() {
  useEffect(() => {
    const q = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s);
    const qa = <T extends Element = HTMLElement>(s: string) => Array.from(document.querySelectorAll<T>(s));
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const hero = q(".lp-hero-pin");
    const panel = q(".lp-hero-panel");
    const heroCard = q(".lp-hero-card");
    const hubPin = q(".lp-hub-pin");
    const tiles = qa(".lp-hub-tile");
    const cards = qa(".lp-way");
    const quote = q(".lp-quote");
    const words = qa(".lp-quote .w, .lp-quote mark");
    const flowPin = q(".lp-flow-pin");
    const track = q(".lp-flow-track");
    const tabs = qa<HTMLButtonElement>(".lp-flow-tabs button");
    const rows = qa(".lp-mq-row");
    const counters = qa("[data-count]");

    let lastY = window.scrollY;
    let skew = 0;
    let raf = 0;

    const progressOf = (pin: HTMLElement) => {
      const r = pin.getBoundingClientRect();
      const span = pin.offsetHeight - window.innerHeight;
      return span > 0 ? clamp(-r.top / span) : 0;
    };

    const frame = () => {
      const wide = window.innerWidth >= 1024;
      const vh = window.innerHeight;

      // Accueil : le panneau noir s'agrandit jusqu'à remplir l'écran, la carte blanche s'efface.
      if (hero && panel && heroCard) {
        const p = wide ? progressOf(hero) : 0;
        const e = clamp(p / 0.6);
        const ease = e < 0.5 ? 2 * e * e : 1 - Math.pow(-2 * e + 2, 2) / 2;
        panel.style.setProperty("--e", ease.toFixed(4));
        panel.style.setProperty("--t", wide ? clamp((p - 0.45) / 0.3).toFixed(3) : "1");
        heroCard.style.setProperty("--fade", clamp(p / 0.35).toFixed(3));
        if (!wide) {
          const top = panel.getBoundingClientRect().top;
          panel.style.setProperty("--rv", clamp((vh * 0.6 - top) / (vh * 0.3)).toFixed(3));
        }
      }

      // Plateforme : les étapes apparaissent l'une après l'autre autour de Here!.
      if (hubPin) {
        const p = wide ? progressOf(hubPin) : 1;
        tiles.forEach((t, i) => t.style.setProperty("--s", clamp((p - i * 0.06) / 0.25).toFixed(3)));
      }

      // Cartes empilées : une carte rétrécit quand la suivante glisse dessus.
      if (window.innerWidth >= 768) {
        cards.forEach((c, i) => {
          const next = cards[i + 1];
          if (!next) {
            c.style.setProperty("--c", "0");
            return;
          }
          const top = parseFloat(getComputedStyle(next).top) || 0;
          const d = next.getBoundingClientRect().top - top;
          c.style.setProperty("--c", clamp(1 - d / c.offsetHeight).toFixed(3));
        });
      } else cards.forEach((c) => c.style.setProperty("--c", "0"));

      // Citation : les mots s'allument au fil du défilement.
      if (quote && words.length) {
        const r = quote.getBoundingClientRect();
        const p = clamp((vh * 0.85 - r.top) / (vh * 0.6));
        const n = words.length;
        words.forEach((w, i) => w.style.setProperty("--o", clamp(p * n - i).toFixed(2)));
      }

      // Here! au travail : les trois parcours défilent de côté pendant que la section reste en place.
      if (flowPin && track) {
        if (wide) {
          const p = progressOf(flowPin);
          const dist = track.scrollWidth - track.clientWidth;
          track.style.transform = `translate3d(${(-dist * p).toFixed(1)}px,0,0)`;
          const idx = Math.min(tabs.length - 1, Math.round(p * (tabs.length - 1)));
          tabs.forEach((t, i) => t.setAttribute("aria-pressed", i === idx ? "true" : "false"));
        } else track.style.transform = "";
      }

      // Bandeau défilant : il penche avec la vitesse du défilement.
      const y = window.scrollY;
      const v = y - lastY;
      lastY = y;
      skew = still ? 0 : skew * 0.88 + clamp(v * -0.08, -14, 14) * 0.12;
      rows.forEach((r) => r.style.setProperty("--skew", `${skew.toFixed(2)}deg`));

      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    // Les onglets mènent au parcours correspondant.
    const onTab = (i: number) => () => {
      if (window.innerWidth >= 1024 && flowPin) {
        const span = flowPin.offsetHeight - window.innerHeight;
        const top = flowPin.getBoundingClientRect().top + window.scrollY;
        const target = top + (span * i) / Math.max(1, tabs.length - 1);
        if (window.__lenis) window.__lenis.scrollTo(target);
        else window.scrollTo({ top: target, behavior: "smooth" });
      } else {
        qa(".lp-flow")[i]?.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    };
    const handlers = tabs.map((t, i) => {
      const h = onTab(i);
      t.addEventListener("click", h);
      return h;
    });

    // Chiffres qui comptent jusqu'à leur valeur.
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (!en.isIntersecting) return;
          const el = en.target as HTMLElement;
          io.unobserve(el);
          const to = Number(el.dataset.count);
          if (still) return;
          const t0 = performance.now();
          const step = (t: number) => {
            const k = clamp((t - t0) / 1200);
            el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))).toLocaleString("fr-FR");
            if (k < 1) requestAnimationFrame(step);
          };
          requestAnimationFrame(step);
        });
      },
      { threshold: 0.5 },
    );
    counters.forEach((c) => io.observe(c));

    return () => {
      cancelAnimationFrame(raf);
      tabs.forEach((t, i) => t.removeEventListener("click", handlers[i]));
      io.disconnect();
    };
  }, []);
  return null;
}
