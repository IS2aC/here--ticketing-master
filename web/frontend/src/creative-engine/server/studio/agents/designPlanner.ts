import { FONT_NOTES } from "@/lib/card/proposals";
import { FONT_CATALOG } from "../../../editor/fontCatalog.ts";
import { GUEST_FONTS } from "../../../host/guestFields.ts";
import { COPY_LIMITS, designSpecSchema, LAYOUTS, SPEC_VERSION, type Concept, type DesignSpec } from "../contracts.ts";
import { LAYOUT_NOTES } from "../composition/assetPlacement.ts";
import type { Budget, CreativeBrief } from "../policy.ts";
import { forPlanner } from "../skills/selector.ts";
import { validateSpec } from "../validateSpec.ts";
import { briefData, UNTRUSTED_NOTE } from "./briefData.ts";
import { AgentError, type StructuredModel } from "./structuredModel.ts";

// Design Planner (spécification § 5) : du concept à la DesignSpec, que le compilateur transforme en document
// éditable. Une spec refusée par validateSpec (ou par le compilateur) a droit à une réparation, avec la liste
// des problèmes ; ensuite le concept échoue.

function system(brief: CreativeBrief, concept: Concept): string {
  const skills = forPlanner(brief.facts.type, concept.styleIds, concept.layout);
  const fonts = FONT_CATALOG.map((f) => `- ${f.family} (${f.kind}) : ${FONT_NOTES[f.family] ?? ""}`).join("\n");
  const layouts = LAYOUTS.map((id) => `- ${id} : ${LAYOUT_NOTES[id]}`).join("\n");
  return `Tu transformes un concept de directeur artistique en spécification de carte d'invitation (1080 × 1350), que le moteur de Here! compose en document éditable.
Tu ne donnes aucune coordonnée : tu choisis une famille de mise en page et ses paramètres, la palette, les polices, le traitement sous les textes et trois formules courtes. Le moteur place, mesure et vérifie.

Familles :
${layouts}
Garde la famille du concept (« ${concept.layout} ») sauf raison forte.

Polices autorisées (uniquement celles-ci) :
${fonts}
- fonts.text : jamais une calligraphie (script) ; date et lieu doivent se lire.
- fonts.accent : jamais une calligraphie non plus (« Invitation personnelle pour » et la phrase de fin font 24 px). La calligraphie se réserve au titre ou au nom de l'invité.
- fonts.accent : pas de police tout en capitales (Cinzel, Bebas Neue) : la phrase de fin s'y lit mal et « 1er » y devient « 1ER ».
- fonts.guest (nom de l'invité) : ${Object.keys(GUEST_FONTS).join(", ")} seulement.
- Deux familles, trois au plus, sur toute la carte.

Palette : background est la couleur du fond, et celle des dégradés et panneaux ; ink (titre, date, nom) doit contraster à 4,5:1 au moins sur background, muted et accent à 3:1 au moins.
${brief.facts.colors.length > 0 ? `Code couleur de l'organisateur : ${brief.facts.colors.slice(0, 2).join(" et ")}. Ces couleurs DOIVENT figurer dans la palette (fond, encre ou accent), au plus légèrement ajustées pour le contraste.\n` : ""}treatment : « none » si l'image laisse une zone calme sous les textes (ou s'il n'y a pas d'image), « gradient » sinon ; « panel » seulement en dernier recours. Le moteur alourdit lui-même si le contraste mesuré ne suffit pas.
copy : formules en français, sans faute ni emoji ; eyebrow ${COPY_LIMITS.eyebrow} caractères au plus (« Nous nous marions » ; une annonce pour l'invité, jamais le nom du concept ni un mot de mise en page), guestLabel ${COPY_LIMITS.guestLabel} (« Invitation personnelle pour »), closing ${COPY_LIMITS.closing} (phrase de fin, sans date). N'invente AUCUN nom, chiffre, lieu, horaire ni contrainte : une formule qui en contient est remplacée.
assets : une image de fond décrite en français (sujet, matière, lumière, palette), toujours, sauf pour type-first (liste vide). Pas de texte, logo ni QR code dans l'image.
framed et numeral : l'image est un portrait des personnes fêtées (inventées), visage entier et visible, jamais un objet ni un tissu seul ; framed : imageSide left, sauf raison forte.
version : ${SPEC_VERSION} ; conceptId : « ${concept.id} ».

Skills :
${skills.text}

${UNTRUSTED_NOTE}
Réponds uniquement avec le JSON demandé.`;
}

/** Spec validée pour ce concept ; `problems` : ce qu'une tentative précédente a fait refuser (réparation). */
export async function planDesign(
  brief: CreativeBrief,
  concept: Concept,
  model: StructuredModel,
  budget: Budget,
  options: { readonly hasImage: boolean; readonly previous?: DesignSpec; readonly problems?: readonly string[]; readonly signal?: AbortSignal },
): Promise<DesignSpec> {
  const ask = async (previous?: DesignSpec, problems?: readonly string[]) => {
    const user = JSON.stringify({
      evenement: briefData(brief),
      concept,
      ...(previous ? { spec_precedente: previous, problemes_a_corriger: problems } : {}),
    });
    return model.complete({ role: "design-planner", name: "design_spec", schema: designSpecSchema, system: system(brief, concept), user }, budget, options.signal);
  };
  let spec = await ask(options.previous, options.problems);
  let checked = validateSpec(spec, { hasImage: options.hasImage, colors: brief.facts.colors });
  if (!checked.ok && !options.previous) {
    spec = await ask(spec, checked.problems);
    checked = validateSpec(spec, { hasImage: options.hasImage, colors: brief.facts.colors });
  }
  if (!checked.ok) throw new AgentError("design-planner", "invalid_output", checked.problems.join(" ; "));
  return checked.spec;
}
