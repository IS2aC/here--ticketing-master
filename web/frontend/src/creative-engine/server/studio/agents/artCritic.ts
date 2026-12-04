import { eventType, type EventType } from "@/lib/event-types";
import { CRITERIA, critiqueSchema, LAYOUTS, REPAIR_OPS, type Concept, type Critique, type Criterion, type DesignSpec } from "../contracts.ts";
import type { Budget, CreativeBrief } from "../policy.ts";
import { forCritic } from "../skills/selector.ts";
import { UNTRUSTED_NOTE } from "./briefData.ts";
import type { StructuredModel } from "./structuredModel.ts";

// Art Critic (spécification §§ 5 et 10) : il regarde la carte rendue (aperçu avec un invité d'exemple et un QR
// fictif) et rend une critique structurée. Il n'écrit rien : ses corrections sont des propositions, que le code
// trie, applique à la spec et revalide. Le score pondéré est calculé ici, pas par le modèle.

export function weightedScore(scores: Critique["scores"]): number {
  const total = (Object.keys(CRITERIA) as Criterion[]).reduce((sum, key) => sum + scores[key] * CRITERIA[key], 0);
  return Math.round(total * 10) / 10;
}

function system(brief: CreativeBrief): string {
  const skills = forCritic(brief.facts.type);
  return `Tu es directeur artistique indépendant. Tu évalues une carte d'invitation numérique (1080 × 1350, lue surtout sur téléphone dans WhatsApp), rendue en image.
Distingue le goût subjectif (observable: false) d'un défaut observable (observable: true) : texte trop petit ou mal coupé, hiérarchie confuse, élément qui en chevauche un autre, image qui gêne la lecture, police inadaptée, couleurs qui se battent, carte qui ne ressemble pas à la demande.

Note de 0 à 10, sans complaisance (7 = correct mais ordinaire, 8 = qu'on enverrait sans gêne, 9 et plus = remarquable) :
- direction : une idée visuelle forte et cohérente ;
- composition : équilibre, marges, espace négatif, chemin de lecture ;
- typography : choix et association des polices, tailles, interlignage, coupures ;
- originality : ni modèle générique, ni cliché ;
- palette : harmonie et justesse des couleurs ;
- premium : perception de qualité et de soin ;
- brief : fidélité au type d'événement, au concept et à la demande.

Pour chaque défaut, propose au plus UNE correction parmi : ${REPAIR_OPS.join(", ")}.
- set-font : target title, text, accent ou guest ; value une police de la liste de la carte ou une autre du catalogue (Playfair Display, Cormorant Garamond, EB Garamond, Bodoni Moda, Cinzel, Marcellus, Italiana, Poppins, Montserrat…) ;
- set-color : target background, ink, muted ou accent ; value #RRGGBB ;
- set-title-scale : value entre 0.7 et 1.4 (actuel dans la spec) ;
- set-density : value airy, balanced ou dense ;
- set-treatment : value none, gradient ou panel ;
- set-layout : value parmi ${LAYOUTS.join(", ")} ;
- set-image-side : value left, right ou top ;
- clear-copy : target eyebrow ou closing ;
- regenerate-image : value, en une phrase, ce que la nouvelle image doit corriger. Seulement si le problème vient de l'image : un défaut typographique se corrige sans nouvelle image.
Laisse target ou value à null quand l'opération n'en a pas besoin ; repair à null si aucune opération ne corrige le défaut.

Ne juge pas le QR code ni le sceau Here! (en bas à droite, imposés et vérifiés par ailleurs), ni le nom de l'invité (un exemple). Le nom de l'invité est toujours centré dans son bloc : ce n'est pas un défaut à signaler.

Skills :
${skills.text}

${UNTRUSTED_NOTE}
Réponds uniquement avec le JSON demandé.`;
}

export interface Review {
  readonly critique: Critique;
  readonly score: number;
}

/** `image` : l'aperçu en JPEG (720 px suffisent pour juger, et coûtent moins cher). */
export function review(
  brief: CreativeBrief,
  concept: Concept,
  spec: DesignSpec,
  image: Uint8Array,
  model: StructuredModel,
  budget: Budget,
  signal?: AbortSignal,
): Promise<Review> {
  return reviewCard(brief, { concept, spec }, image, model, budget, signal);
}

/** Critique d'une carte quelconque ; `design` null : carte sans concept ni spec (V1, pour le banc d'essai). */
export async function reviewCard(
  brief: CreativeBrief,
  design: { readonly concept: Concept; readonly spec: DesignSpec } | null,
  image: Uint8Array,
  model: StructuredModel,
  budget: Budget,
  signal?: AbortSignal,
): Promise<Review> {
  // Brief anonymisé : ni titre, ni noms, ni lieu ; le critique juge la forme.
  const user = JSON.stringify({
    evenement: eventType(brief.facts.type as EventType).label,
    demande: brief.intent || null,
    code_couleur: brief.facts.colors.length > 0 ? brief.facts.colors : null,
    ...(design && {
      concept: { name: design.concept.name, rationale: design.concept.rationale, visualMotif: design.concept.visualMotif, mood: design.concept.mood },
      spec: { layout: design.spec.layout, params: design.spec.params, palette: design.spec.palette, fonts: design.spec.fonts, treatment: design.spec.treatment },
    }),
  });
  const critique = await model.complete(
    { role: "art-critic", name: "critique", schema: critiqueSchema, system: system(brief), user, images: [{ mimeType: "image/jpeg", bytes: image }] },
    budget,
    signal,
  );
  return { critique, score: weightedScore(critique.scores) };
}
