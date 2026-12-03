import "konva/skia-backend";
import { FontLibrary } from "skia-canvas";
import { registerTextMeasurer } from "../../editor/textMeasure.ts";
import { measureKonvaTextHeight } from "./measureText.ts";

// Konva dans Node (Creative Engine V2, ADR-001 décision 3) : skia-canvas remplace le DOM. Les polices sont
// chargées depuis leurs fichiers, et le moteur mesure les textes comme dans le navigateur ; sans mesureur,
// l'ajustement des textes (fittedFontSize) ne voit que la hauteur stockée et réduit tout au minimum.

const loadFonts = FontLibrary.use.bind(FontLibrary);
let ready = false;

/** À appeler avant toute composition ou tout rendu dans Node ; sans effet après le premier appel. */
export function prepareNodeCanvas(fonts: readonly { readonly family: string; readonly files: readonly string[] }[]): void {
  if (ready) return;
  for (const { family, files } of fonts) if (files.length > 0) loadFonts(family, [...files]);
  // Les polices sont déjà chargées : rien à attendre.
  registerTextMeasurer({ measure: measureKonvaTextHeight, prepare: async () => {} });
  ready = true;
}
