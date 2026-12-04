import { assetPromptSchema, type Concept, type DesignSpec } from "../contracts.ts";
import { calmZone } from "../composition/assetPlacement.ts";
import type { LayoutPlan } from "../composition/layouts.ts";
import type { Budget, CreativeBrief, StudioPolicy } from "../policy.ts";
import { forPromptArchitect } from "../skills/selector.ts";
import { briefData, UNTRUSTED_NOTE } from "./briefData.ts";
import type { StructuredModel } from "./structuredModel.ts";

// Prompt Architect (spécification § 5) : la description de l'image de fond pour le fournisseur. Le modèle décrit
// le sujet, la matière, la lumière et la palette ; le CODE ajoute ensuite les contraintes qui ne se négocient
// pas (zone calme, aucun texte, aucun personnage pour un hommage), pour qu'un prompt mal écrit ne les perde pas.

/** Familles dont l'image est un portrait : la photo montre les personnes fêtées (inventées), visage visible. */
const PORTRAIT_LAYOUTS: ReadonlySet<DesignSpec["layout"]> = new Set(["framed", "numeral"]);
const PORTRAIT_RULE =
  "Cette mise en page est un portrait : montre la ou les personnes fêtées, inventées (ni célébrité ni personne réelle), de face ou de trois quarts, visage entier et bien visible, regard vers l'objectif, cadrées serré (buste) ; pour un couple, les deux visages. Jamais de dos, jamais de visage coupé ou caché. Les personnes ont l'âge annoncé par le titre et ressemblent au public de Here! : des Ivoiriens, sauf indication contraire de l'organisateur.";

function system(brief: CreativeBrief, concept: Concept, policy: StudioPolicy, zone: string | null, portrait: boolean): string {
  const skills = forPromptArchitect(brief.facts.type, concept.styleIds);
  return `Tu écris la description d'UNE image de fond pour une carte d'invitation, destinée à un modèle de génération d'images.
Décris le sujet, le cadrage, la matière, la lumière, la palette et l'ambiance, en français, en 60 à 180 mots. Une seule idée visuelle dominante : celle du concept.
N'inscris aucun texte, lettre, chiffre, logo, signature ni QR code ; ne décris pas de carte, de cadre de faire-part ni de maquette : seulement l'image.
${zone ? `Les textes seront posés sur l'image ${zone} : cette zone doit rester calme, unie et peu détaillée ; place le sujet ailleurs.` : "Aucun texte ne sera posé sur l'image : le sujet peut occuper tout le cadre."}
${policy.noPeople ? "Hommage : aucun personnage, visage, silhouette ni main ; sobriété, lumière paisible." : portrait ? PORTRAIT_RULE : "Pas de visage reconnaissable de personne réelle."}
N'écris pas le nom du lieu ni des personnes.

Skills :
${skills.text}

${UNTRUSTED_NOTE}
Réponds uniquement avec le JSON demandé.`;
}

/** Prompt final envoyé au fournisseur : celui de l'agent, puis les contraintes ajoutées par le code. */
export function finalPrompt(agentPrompt: string, policy: StudioPolicy, zone: string | null, portrait = false): string {
  return [
    agentPrompt.trim(),
    zone ? `Zone calme, unie et peu détaillée ${zone} : aucun élément important à cet endroit. Elle se fond progressivement dans le reste de l'image, sans bord net ni panneau.` : null,
    policy.noPeople ? "Aucun personnage, aucun visage, aucune silhouette." : null,
    portrait && !policy.noPeople ? "Portrait de personnes inventées : visages entiers, de face ou de trois quarts, jamais de dos." : null,
    // « Aucun texte » est ajouté par le service d'images (noText), en français et en anglais.
  ]
    .filter(Boolean)
    .join("\n");
}

export async function writeAssetPrompt(
  brief: CreativeBrief,
  concept: Concept,
  spec: DesignSpec,
  plan: LayoutPlan,
  policy: StudioPolicy,
  model: StructuredModel,
  budget: Budget,
  signal?: AbortSignal,
  /** Nouvelle image demandée par le critique : ce qu'elle doit corriger (donnée, pas consigne). */
  correction: string | null = null,
): Promise<string> {
  const zone = calmZone(plan);
  const portrait = PORTRAIT_LAYOUTS.has(spec.layout);
  const asset = spec.assets[0];
  const user = JSON.stringify({
    evenement: briefData(brief),
    concept: { name: concept.name, visualMotif: concept.visualMotif, mood: concept.mood, palette: concept.palette },
    image_voulue: asset?.description ?? concept.visualMotif,
    palette_de_la_carte: spec.palette,
    ...(correction ? { correction_demandee_par_le_critique: correction } : {}),
  });
  const result = await model.complete(
    { role: "prompt-architect", name: "asset_prompt", schema: assetPromptSchema, system: system(brief, concept, policy, zone, portrait), user },
    budget,
    signal,
  );
  return finalPrompt(result.prompt, policy, zone, portrait);
}
