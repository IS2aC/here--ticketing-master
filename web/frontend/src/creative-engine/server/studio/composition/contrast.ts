import type { HexColor, TextElement } from "../../../domain/elements/types.ts";
import { targetContrast } from "../../../editor/colors.ts";
import type { Pixels } from "./preview.ts";

// Contraste mesuré sur le rendu réel (spécification § 8), pas sur la palette : sous chaque texte, on lit les
// pixels du fond (carte dessinée SANS les textes) et on calcule le contraste de la couleur du texte avec chacun.
// Le chiffre retenu est le 10e centile : 90 % du fond sous le texte atteint au moins ce contraste. Une moyenne
// cacherait une bande claire au milieu d'une photo sombre.

const linear = (channel: number) => {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

/** Luminance relative WCAG, d'après une table de 256 valeurs. */
const LINEAR = Array.from({ length: 256 }, (_, i) => linear(i));
const luminance = (r: number, g: number, b: number) => 0.2126 * LINEAR[r]! + 0.7152 * LINEAR[g]! + 0.0722 * LINEAR[b]!;

function luminanceOfHex(color: HexColor): number {
  const n = Number.parseInt(color.slice(1, 7), 16);
  return luminance((n >> 16) & 255, (n >> 8) & 255, n & 255);
}

/** Luminances du fond sous une boîte, un pixel sur `step` dans chaque sens. */
export function backgroundLuminances(pixels: Pixels, box: Pick<TextElement, "x" | "y" | "width" | "height">, step = 3): Float64Array {
  const x0 = Math.max(0, Math.floor(box.x));
  const y0 = Math.max(0, Math.floor(box.y));
  const x1 = Math.min(pixels.width, Math.ceil(box.x + box.width));
  const y1 = Math.min(pixels.height, Math.ceil(box.y + box.height));
  const values: number[] = [];
  for (let y = y0; y < y1; y += step) {
    for (let x = x0; x < x1; x += step) {
      const i = (y * pixels.width + x) * 4;
      values.push(luminance(pixels.data[i]!, pixels.data[i + 1]!, pixels.data[i + 2]!));
    }
  }
  return Float64Array.from(values);
}

/** Contraste au 10e centile entre `color` et le fond mesuré. */
export function contrastOn(color: HexColor, background: Float64Array): number {
  if (background.length === 0) return 21;
  const text = luminanceOfHex(color);
  const ratios = Array.from(background, (bg) => (Math.max(text, bg) + 0.05) / (Math.min(text, bg) + 0.05)).sort((a, b) => a - b);
  return ratios[Math.floor(ratios.length * 0.1)]!;
}

export interface TextCheck {
  readonly name: string;
  readonly color: HexColor;
  readonly ratio: number;
  readonly target: number;
  readonly passed: boolean;
}

/**
 * Couleur lisible pour un texte : la sienne si elle suffit, sinon la première des `candidates` qui suffit,
 * sinon la meilleure. Le texte n'est pas déplacé ici : c'est le traitement (dégradé, panneau) qui s'alourdit.
 */
export function readableOn(element: TextElement, background: Float64Array, candidates: readonly HexColor[]): TextCheck {
  const target = targetContrast(element);
  let best: TextCheck | null = null;
  for (const color of [element.style.color, ...candidates]) {
    const ratio = contrastOn(color, background);
    const check = { name: element.name ?? element.id, color, ratio: Math.round(ratio * 100) / 100, target, passed: ratio >= target };
    if (check.passed) return check;
    if (!best || check.ratio > best.ratio) best = check;
  }
  return best!;
}
