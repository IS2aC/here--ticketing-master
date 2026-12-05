"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";

export interface CarouselCard {
  readonly src: string;
  readonly event: string;
  /** Carte créée par l'IA : la phrase de l'organisateur. Sinon, une note sur le modèle utilisé. */
  readonly idea?: string;
  readonly note?: string;
  readonly alt: string;
}

/** Carrousel des cartes créées avec Here! (IA ou modèles) : défilement natif (doigt, molette, clavier) et deux flèches. */
export function CardCarousel({ cards }: { cards: readonly CarouselCard[] }) {
  const track = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  const update = useCallback(() => {
    const el = track.current;
    if (!el) return;
    setEdges({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 8 });
  }, []);

  useEffect(() => {
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [update]);

  const go = (step: number) => {
    const el = track.current;
    const item = el?.querySelector<HTMLElement>(".lp-carousel-item");
    if (!el || !item) return;
    el.scrollBy({ left: step * (item.offsetWidth + 32), behavior: "smooth" });
  };

  return (
    <div className="lp-carousel" aria-roledescription="carrousel" aria-label="Cartes créées avec Here!">
      <div className="lp-carousel-track" ref={track} onScroll={update} tabIndex={0}>
        {cards.map((card, i) => (
          <figure key={card.src} className="lp-carousel-item" aria-roledescription="diapositive" aria-label={`${i + 1} sur ${cards.length} : ${card.event}`}>
            <Image src={card.src} alt={card.alt} width={720} height={900} sizes="(max-width: 767px) 82vw, 380px" />
            <figcaption>
              <strong>{card.event}</strong>
              <span>{card.idea ? `« ${card.idea} »` : card.note}</span>
            </figcaption>
          </figure>
        ))}
      </div>
      <div className="lp-carousel-nav">
        <button type="button" onClick={() => go(-1)} disabled={edges.start} aria-label="Cartes précédentes">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M20 12H4M10 6l-6 6 6 6" />
          </svg>
        </button>
        <button type="button" onClick={() => go(1)} disabled={edges.end} aria-label="Cartes suivantes">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 12h16M14 6l6 6-6 6" />
          </svg>
        </button>
      </div>
    </div>
  );
}
