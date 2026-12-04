export interface Testimonial {
  /** Prénom (et initiale) de la personne, avec son accord. */
  readonly name: string;
  /** Type d'événement et ville, par exemple « Mariage · Abidjan ». */
  readonly event: string;
  /** Avis tel qu'il a été donné, sans retouche de sens. */
  readonly quote: string;
  /** Photo fournie par la personne (chemin sous /public), facultative. */
  readonly photo?: string;
}

/**
 * Avis réels d'organisateurs, publiés avec leur accord.
 * Tant que la liste est vide, la bande de témoignages ne s'affiche pas.
 * Ne jamais y mettre d'avis inventé ni de photo générée.
 */
export const TESTIMONIALS: readonly Testimonial[] = [];
