import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse, type Font } from "opentype.js";
import type { FontWeight } from "../../../domain/elements/types.ts";
import { FONT_CATALOG, type FontKind } from "../../../editor/fontCatalog.ts";
import { GUEST_FONTS } from "../../../host/guestFields.ts";

// Registre des polices du studio V2 : les familles de l'éditeur (FONT_CATALOG), avec leurs fichiers locaux lus
// dans styles/fonts.css. Le LLM ne reçoit que les identifiants de ce registre ; le rendu serveur charge les
// mêmes fichiers que le navigateur. Rien n'est téléchargé.

export interface FontFace {
  readonly family: string;
  /** Graisse fixe, ou plage d'une police variable. */
  readonly weight: readonly [FontWeight, FontWeight];
  readonly style: "normal" | "italic";
  /** Chemin absolu du fichier. */
  readonly file: string;
}

export interface RegisteredFont {
  /** Identifiant donné au LLM : le nom de la famille, tel que le document l'écrit. */
  readonly id: string;
  readonly kind: FontKind;
  readonly weights: readonly FontWeight[];
  readonly italicWeights: readonly FontWeight[];
  /** Utilisable pour le nom de l'invité : Satori a le fichier (lib/card/fonts.ts). */
  readonly guest: boolean;
  readonly faces: readonly FontFace[];
}

const ROOT = process.cwd();
const CSS = join(ROOT, "src/creative-engine/styles/fonts.css");

/** URL de fonts.css → fichier : `/creative-engine/fonts/…` est servi depuis public/, le reste est relatif au CSS. */
function fileOf(url: string): string {
  return url.startsWith("/") ? join(ROOT, "public", url) : join(ROOT, "src/creative-engine/styles", url);
}

/** Blocs @font-face de fonts.css. */
export function parseFontFaces(css: string): FontFace[] {
  const faces: FontFace[] = [];
  for (const block of css.match(/@font-face\s*{[^}]*}/g) ?? []) {
    const family = /font-family:\s*"([^"]+)"/.exec(block)?.[1];
    const weights = /font-weight:\s*(\d+)(?:\s+(\d+))?/.exec(block);
    const style = /font-style:\s*(normal|italic)/.exec(block)?.[1] ?? "normal";
    const url = /url\("([^"]+)"\)/.exec(block)?.[1];
    if (!family || !weights || !url) continue;
    const low = Number(weights[1]) as FontWeight;
    const high = Number(weights[2] ?? weights[1]) as FontWeight;
    faces.push({ family, weight: [low, high], style: style as FontFace["style"], file: fileOf(url) });
  }
  return faces;
}

let registry: readonly RegisteredFont[] | null = null;

export function fontRegistry(): readonly RegisteredFont[] {
  if (!registry) {
    const faces = parseFontFaces(readFileSync(CSS, "utf8"));
    registry = FONT_CATALOG.map((option) => ({
      id: option.family,
      kind: option.kind,
      weights: option.weights,
      italicWeights: option.italicWeights,
      guest: option.family in GUEST_FONTS,
      faces: faces.filter((face) => face.family === option.family),
    }));
  }
  return registry;
}

export function findFont(id: string): RegisteredFont | undefined {
  return fontRegistry().find((font) => font.id === id);
}

/** Fichier qui dessine cette graisse et ce style ; undefined si la famille ne l'a pas (pas de graisse simulée). */
export function faceFor(id: string, weight: FontWeight, style: "normal" | "italic"): FontFace | undefined {
  const font = findFont(id);
  if (!font) return undefined;
  const offered = style === "italic" ? font.italicWeights : font.weights;
  if (!offered.includes(weight)) return undefined;
  return font.faces.find((face) => face.style === style && face.weight[0] <= weight && weight <= face.weight[1]);
}

const parsed = new Map<string, Font>();

/** Caractères de `text` que le fichier de cette police ne sait pas dessiner (espaces et retours ignorés). */
export function missingGlyphs(id: string, weight: FontWeight, style: "normal" | "italic", text: string): string[] {
  const face = faceFor(id, weight, style);
  if (!face) return [...new Set(text.replace(/\s/g, ""))];
  let font = parsed.get(face.file);
  if (!font) {
    font = parse(readFileSync(face.file).buffer as ArrayBuffer);
    parsed.set(face.file, font);
  }
  const checked = font;
  return [...new Set(text.replace(/\s/g, ""))].filter((c) => checked.charToGlyphIndex(c) === 0);
}
