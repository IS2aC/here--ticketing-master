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

/** Distance RVB sous laquelle une couleur de la palette « est » celle de l'organisateur (ajustée pour le contraste). */
const SAME_COLOR = 48;

function rgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function colorDistance(a: string, b: string): number {
  const [x, y] = [rgb(a), rgb(b)];
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
}

/** Teinte (degrés) et saturation (0 à 1, HSL) d'une couleur. */
function hueOf(hex: string): { hue: number; saturation: number } {
  const [r, g, b] = rgb(hex).map((v) => v / 255) as [number, number, number];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const l = (max + min) / 2;
  if (d === 0) return { hue: 0, saturation: 0 };
  const saturation = d / (1 - Math.abs(2 * l - 1));
  const hue = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { hue: hue * 60, saturation };
}

/**
 * La palette « contient » la couleur de l'organisateur : la même à peu près, ou la même teinte plus claire ou plus
 * sombre (un or assombri pour être lisible sur un fond clair reste de l'or).
 */
export function sameColor(palette: string, wanted: string): boolean {
  if (colorDistance(palette, wanted) < SAME_COLOR) return true;
  const [p, w] = [hueOf(palette), hueOf(wanted)];
  const gap = Math.min(Math.abs(p.hue - w.hue), 360 - Math.abs(p.hue - w.hue));
  return p.saturation > 0.25 && w.saturation > 0.25 && gap < 15;
}

/**
 * `hasImage` : le concept prévoit une image (la règle par défaut, ADR-006 § 10) ; `colors` : le code couleur de
 * l'organisateur, dont les deux premières couleurs doivent se retrouver dans la palette.
 */
export function validateSpec(input: unknown, options: { readonly hasImage: boolean; readonly colors?: readonly string[] }): SpecResult {
  const parsed = designSpecSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, problems: parsed.error.issues.slice(0, 8).map((i) => `${i.path.join(".") || "spec"} : ${i.message}`) };
  const spec = parsed.data;
  const problems: string[] = [];

  if (NEEDS_IMAGE.has(spec.layout) && !options.hasImage) problems.push(`layout : « ${spec.layout} » demande une image de fond`);
  if (NEEDS_IMAGE.has(spec.layout) && spec.assets.length === 0) problems.push(`assets : « ${spec.layout} » demande une image de fond`);
  else if (options.hasImage && spec.assets.length === 0) problems.push("assets : ce concept prévoit une image, décris-la");
  if (options.hasImage && spec.layout === "type-first") problems.push("layout : ce concept prévoit une image, « type-first » n'en a pas");
  const palette = Object.values(spec.palette);
  for (const color of (options.colors ?? []).slice(0, 2)) {
    if (/^#[0-9A-Fa-f]{6}$/.test(color) && !palette.some((p) => sameColor(p, color)))
      problems.push(`palette : le code couleur de l'organisateur (${color.toUpperCase()}) doit figurer dans la palette (fond, encre ou accent)`);
  }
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
