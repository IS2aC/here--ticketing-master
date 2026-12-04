import type { Box, LayoutId } from "../contracts.ts";
import type { LayoutPlan } from "./layouts.ts";

// Ce que les agents doivent savoir des familles de mise en page, et la place de l'image dans chacune : format à
// demander au fournisseur, zones calmes où les textes seront posés. Calculé par le code, à partir du plan.

/** Description des familles pour le Design Planner et l'Art Director. */
export const LAYOUT_NOTES: Record<LayoutId, string> = {
  centered: "image plein cadre (facultative), textes centrés au milieu de la carte ; classique, cérémonieux.",
  editorial: "image en bandeau sur le haut (environ 40 %), textes alignés à gauche dessous sur la couleur du fond ; magazine, très lisible.",
  split: "image sur une moitié verticale (params.imageSide : left ou right), textes sur l'autre moitié, sur la couleur du fond ; diptyque net.",
  asymmetric: "image plein cadre, gros titre aligné à gauche en haut ; affiche, audacieux. Le haut de l'image doit être calme.",
  "full-bleed": "image plein cadre, textes alignés à gauche dans le bas ; immersif. Le bas de l'image doit être calme.",
  "type-first": "pas d'image : la typographie fait la carte, sur la couleur du fond ; épuré, lettré.",
  framed:
    "photo encadrée d'un filet, comme un tirage posé sur la carte (params.imageSide : left ou right), titre et formule à côté, date et lieu dessous, bord de la carte rayé à l'accent ; chaleureux, familial. Pour un couple, une famille, une dot, un mariage : la photo montre les personnes, cadrées serré.",
  numeral:
    "le chiffre de l'âge en très grand à l'accent, le prénom dessous, portrait sur la droite qui se fond dans la couleur du fond ; affiche, festif. Seulement pour un anniversaire dont le titre donne l'âge ; le tiers gauche de l'image doit être calme.",
};

const pct = (value: number) => `${Math.round(value * 100)} %`;

function overlap(a: Box, b: Box): Box | null {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const right = Math.min(a.x + a.width, b.x + b.width);
  const bottom = Math.min(a.y + a.height, b.y + b.height);
  return right > x && bottom > y ? { x, y, width: right - x, height: bottom - y } : null;
}

/**
 * Zone calme dans l'image, en pourcentages de l'image : là où le texte sera posé. null si aucun texte n'est
 * posé sur l'image (editorial, split) : le sujet peut alors occuper tout le cadre.
 */
export function calmZone(plan: LayoutPlan): string | null {
  if (!plan.image) return null;
  const zone = overlap(plan.image, plan.column);
  if (!zone) return null;
  const { image } = plan;
  const left = (zone.x - image.x) / image.width;
  const top = (zone.y - image.y) / image.height;
  const right = (zone.x + zone.width - image.x) / image.width;
  const bottom = (zone.y + zone.height - image.y) / image.height;
  return `de ${pct(left)} à ${pct(right)} de la largeur et de ${pct(top)} à ${pct(bottom)} de la hauteur`;
}

/** Format à demander au fournisseur : le ratio annoncé le plus proche de la place de l'image (recadrée ensuite). */
export function imageSize(plan: LayoutPlan, sizes: readonly string[]): string | undefined {
  if (!plan.image || sizes.length === 0) return sizes[0];
  const wanted = plan.image.width / plan.image.height;
  const ratio = (size: string) => {
    const [w, h] = size.split(/[:x]/).map(Number);
    return w && h ? w / h : 1;
  };
  return [...sizes].sort((a, b) => Math.abs(Math.log(ratio(a) / wanted)) - Math.abs(Math.log(ratio(b) / wanted)))[0];
}
