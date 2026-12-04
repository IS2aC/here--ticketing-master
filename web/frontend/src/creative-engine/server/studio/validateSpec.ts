import type { HexColor } from "../../domain/elements/types.ts";
import { contrastRatio } from "../../editor/colors.ts";
import { FONT_CATALOG } from "../../editor/fontCatalog.ts";
import { designSpecSchema, type DesignSpec } from "./contracts.ts";
import { NEEDS_IMAGE } from "./composition/layouts.ts";

// Validation d'une DesignSpec en deux temps : le schéma (forme), puis le sens (ce que le schéma ne peut pas
// dire). Une spec refusée n'est jamais « réparée en silence » : la liste des problèmes part au Design Planner
// (réparation bornée, phase 4) ou fait échouer le candidat.

export type SpecResult = { readonly ok: true; readonly spec: DesignSpec } | { readonly ok: false; readonly problems: readonly string[] };

/** Polices du catalogue dont les minuscules sont des capitales (vérifié sur les fichiers de police). */
export const CAPS_ONLY: ReadonlySet<string> = new Set(["Cinzel", "Bebas Neue"]);

const kindOf = (family: string) => FONT_CATALOG.find((f) => f.family === family)?.kind;

export function validateSpec(input: unknown, options: { readonly hasImage: boolean }): SpecResult {
  const parsed = designSpecSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, problems: parsed.error.issues.slice(0, 8).map((i) => `${i.path.join(".") || "spec"} : ${i.message}`) };
  const spec = parsed.data;
  const problems: string[] = [];

  if (NEEDS_IMAGE.has(spec.layout) && !options.hasImage) problems.push(`layout : « ${spec.layout} » demande une image de fond`);
  if (NEEDS_IMAGE.has(spec.layout) && spec.assets.length === 0) problems.push(`assets : « ${spec.layout} » demande une image de fond`);
  // Date, lieu et tenue doivent se lire : pas de calligraphie pour le texte courant.
  if (kindOf(spec.fonts.text) === "script") problems.push("fonts.text : une calligraphie n'est pas lisible pour la date et le lieu");
  // Surtitre de l'invité et phrase de fin : 24 à 26 px. Une calligraphie à cette taille ne se lit pas (essai réel du 04/12).
  // Polices sans minuscules (petites capitales) : une phrase entière et « 1er » s'y lisent mal (« 1ER MARS »).
  if (CAPS_ONLY.has(spec.fonts.accent)) problems.push(`fonts.accent : ${spec.fonts.accent} n'a que des capitales, illisible pour une phrase et pour « 1er »`);
  if (kindOf(spec.fonts.accent) === "script") problems.push("fonts.accent : une calligraphie n'est pas lisible à la taille des petites formules");
  const { background, ink, muted, accent } = spec.palette;
  // Contraste de la palette sur son propre fond : les dégradés et panneaux sont de cette couleur. Le contraste
  // réel, sur l'image, est mesuré après le rendu.
  if (contrastRatio(ink as HexColor, background as HexColor) < 4.5) problems.push("palette.ink : contraste sur background inférieur à 4,5");
  if (contrastRatio(muted as HexColor, background as HexColor) < 3) problems.push("palette.muted : contraste sur background inférieur à 3");
  if (contrastRatio(accent as HexColor, background as HexColor) < 3) problems.push("palette.accent : contraste sur background inférieur à 3");

  return problems.length > 0 ? { ok: false, problems } : { ok: true, spec };
}
