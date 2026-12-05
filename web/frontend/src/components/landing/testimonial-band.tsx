import Image from "next/image";
import type { Testimonial } from "./testimonials";

function Item({ t, repeat = false }: { t: Testimonial; repeat?: boolean }) {
  return (
    <figure className={repeat ? "lp-tm-item lp-tm-rep" : "lp-tm-item"} aria-hidden={repeat || undefined}>
      <blockquote>« {t.quote} »</blockquote>
      <figcaption>
        {t.photo ? (
          <Image src={t.photo} alt="" width={48} height={48} />
        ) : (
          <span className="lp-tm-initial" aria-hidden="true">{t.name.charAt(0)}</span>
        )}
        <span>
          <strong>{t.name}</strong>
          <small>{t.event}</small>
        </span>
      </figcaption>
    </figure>
  );
}

/** Bande défilante d'avis d'organisateurs. Ne rend rien tant qu'il n'y a pas d'avis réels. */
export function TestimonialBand({ items }: { items: readonly Testimonial[] }) {
  if (items.length === 0) return null;
  // Une moitié de bande doit dépasser la largeur d'un grand écran (cartes de 384 px), sinon la boucle laisse un vide.
  const half = Array.from({ length: Math.ceil(6 / items.length) }, () => items).flat();
  return (
    <section className="lp-tm" aria-labelledby="lp-tm-title">
      <h2 id="lp-tm-title" className="lp-tm-title">Ils ont organisé avec Here!</h2>
      <div className="lp-tm-viewport">
        <div className="lp-tm-track">
          {half.map((t, i) => <Item key={i} t={t} repeat={i >= items.length} />)}
          {/* Copie pour une boucle sans à-coup, ignorée par les lecteurs d'écran. */}
          <div className="lp-tm-copy" aria-hidden="true">
            {half.map((t, i) => <Item key={i} t={t} />)}
          </div>
        </div>
      </div>
    </section>
  );
}
