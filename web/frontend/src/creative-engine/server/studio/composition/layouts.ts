import { CANVAS, STUB } from "@/lib/card/layout";
import type { Box, DesignSpec, LayoutId } from "../contracts.ts";

// Familles de mise en page du studio V2 (spécification § 8) : des fonctions déterministes. Le LLM choisit la
// famille et ses paramètres ; ici, le code place l'image, la colonne de texte et la zone du traitement.
// Toutes laissent le bas de la carte au talon de billet (nom de l'invité, QR code, sceau Here!) : aucun texte n'y entre.

const { width: W, height: H } = CANVAS;

/** Talon de billet, plus une marge : aucun texte de la colonne n'y entre. */
export const SEAL_ZONE: Box = { x: 0, y: STUB.top - 24, width: W, height: H - STUB.top + 24 };
/** Tuile du QR code dans le talon. */
export const SEAL_BOX: Box = { x: STUB.qr.x, y: STUB.qr.y, width: STUB.qr.size, height: STUB.qr.size };

export interface LayoutPlan {
  readonly layout: LayoutId;
  /** Emplacement de l'image de fond (recadrée en cover) ; null : pas d'image. */
  readonly image: Box | null;
  readonly column: Box;
  readonly align: "left" | "center";
  /** Où le bloc de texte se cale dans la colonne quand il est plus court qu'elle. */
  readonly anchor: "top" | "center" | "bottom";
  /** Zone du dégradé ou du panneau, s'il y en a un. */
  readonly scrim: Box;
  /** Sens du dégradé : vers le bas (opaque en bas), vers le haut (opaque en haut), sur le côté gauche ou uniforme. */
  readonly fade: "down" | "up" | "band" | "side" | "flat";
  /** Taille de base du titre, avant `titleScale`. */
  readonly titleBase: number;
  /** Multiplicateur des espaces entre blocs. */
  readonly gap: number;
  /** Deuxième colonne, sous la première : date, lieu et tenue y vont (framed). */
  readonly lower?: Box;
  /** Bord rayé de la carte (framed). */
  readonly stripe?: Box;
}

/** Photo encadrée de « framed », et largeur de son bord rayé. */
export const FRAMED = { photo: { width: 470, height: 640 }, top: 96, stripe: 40 } as const;
/** Début de l'image de « numeral » et largeur du fondu qui la mêle à la couleur du fond. */
export const NUMERAL = { imageX: 340, fade: 460, column: 540 } as const;

const MARGIN = { airy: 96, balanced: 80, dense: 64 } as const;
const GAP = { airy: 1.3, balanced: 1, dense: 0.8 } as const;

/** Bas de toute colonne : au-dessus du talon. */
const ABOVE_SEAL = SEAL_ZONE.y - 24;

const inflate = (box: Box, by: number): Box => ({
  x: Math.max(0, box.x - by),
  y: Math.max(0, box.y - by),
  width: Math.min(W, box.x + box.width + by) - Math.max(0, box.x - by),
  height: Math.min(H, box.y + box.height + by) - Math.max(0, box.y - by),
});

/**
 * Hauteurs du bandeau image d'« editorial », de la plus généreuse à la plus serrée : avec les tailles minimales
 * lisibles, une longue liste de textes ne tient pas toujours sous un bandeau de 560 px (banc V2b, 04/12).
 */
export const EDITORIAL_BANDS = [560, 480, 400, 320] as const;

/** Haut de la zone de texte de « full-bleed », du plus bas au plus haut : même logique, au-dessus du talon. */
export const FULL_BLEED_TOPS = [460, 380, 300] as const;

/**
 * Plan de la carte. `hasImage` : une image de fond est fournie (les familles qui en exigent une sont vérifiées avant).
 * `room` : cran de place supplémentaire pour les textes, essayé par le compilateur quand ils ne tiennent pas.
 */
export function planLayout(spec: Pick<DesignSpec, "layout" | "params">, hasImage: boolean, room = 0): LayoutPlan {
  const m = MARGIN[spec.params.density];
  const gap = GAP[spec.params.density];
  const full: Box = { x: 0, y: 0, width: W, height: H };
  switch (spec.layout) {
    case "centered": {
      const column = { x: m + 40, y: m + 60, width: W - 2 * (m + 40), height: ABOVE_SEAL - (m + 60) };
      return { layout: "centered", image: hasImage ? full : null, column, align: "center", anchor: "center", scrim: inflate(column, 48), fade: "band", titleBase: 92, gap };
    }
    case "editorial": {
      const band = EDITORIAL_BANDS[Math.min(room, EDITORIAL_BANDS.length - 1)]!;
      const column = { x: m, y: band + 48, width: W - 2 * m, height: ABOVE_SEAL - band - 48 };
      return {
        layout: "editorial",
        image: hasImage ? { x: 0, y: 0, width: W, height: band } : null,
        column,
        align: "left",
        anchor: "top",
        scrim: { x: 0, y: band - 120, width: W, height: H - band + 120 },
        fade: "down",
        titleBase: 96,
        gap,
      };
    }
    case "split": {
      const half = W / 2;
      if (spec.params.imageSide === "right") {
        const column = { x: m, y: m, width: half - 2 * m + 24, height: ABOVE_SEAL - m };
        return { layout: "split", image: hasImage ? { x: half, y: 0, width: half, height: H } : null, column, align: "left", anchor: "center", scrim: { x: 0, y: 0, width: half, height: H }, fade: "flat", titleBase: 80, gap };
      }
      const column = { x: half + m - 24, y: m, width: half - 2 * m + 24, height: ABOVE_SEAL - m };
      return { layout: "split", image: hasImage ? { x: 0, y: 0, width: half, height: H } : null, column, align: "left", anchor: "center", scrim: { x: half, y: 0, width: half, height: H }, fade: "flat", titleBase: 80, gap };
    }
    case "asymmetric": {
      const column = { x: m, y: m, width: 640, height: Math.min(860, ABOVE_SEAL - m) };
      return { layout: "asymmetric", image: hasImage ? full : null, column, align: "left", anchor: "top", scrim: { x: 0, y: 0, width: W, height: 1000 }, fade: "up", titleBase: 124, gap };
    }
    case "full-bleed": {
      const top = FULL_BLEED_TOPS[Math.min(room, FULL_BLEED_TOPS.length - 1)]!;
      const column = { x: m, y: top + 60, width: W - 2 * m, height: ABOVE_SEAL - top - 60 };
      return { layout: "full-bleed", image: hasImage ? full : null, column, align: "left", anchor: "bottom", scrim: { x: 0, y: top - 80, width: W, height: H - top + 80 }, fade: "down", titleBase: 96, gap };
    }
    case "framed": {
      const { photo, top, stripe } = FRAMED;
      const right = spec.params.imageSide === "right";
      // Photo d'un côté, bord rayé de l'autre ; titre et formule à côté de la photo, date et lieu dessous.
      const inner = { left: right ? stripe + 48 : m, right: right ? W - m : W - stripe - 32 };
      const image = { x: right ? inner.right - photo.width : inner.left, y: top, ...photo };
      const column = right
        ? { x: inner.left, y: top, width: image.x - 56 - inner.left, height: photo.height }
        : { x: image.x + photo.width + 56, y: top, width: inner.right - (image.x + photo.width + 56), height: photo.height };
      const lowerY = top + photo.height + 44;
      const lower = { x: inner.left, y: lowerY, width: inner.right - inner.left, height: ABOVE_SEAL - lowerY };
      const stripeBox = { x: right ? 0 : W - stripe, y: 0, width: stripe, height: H };
      return { layout: "framed", image: hasImage ? image : null, column, align: "left", anchor: "center", scrim: column, fade: "flat", titleBase: 108, gap, lower, stripe: stripeBox };
    }
    case "numeral": {
      // Chiffre de l'âge, prénom, date et lieu à gauche ; portrait à droite, fondu dans la couleur du fond.
      const column = { x: m, y: m, width: NUMERAL.column, height: ABOVE_SEAL - m };
      const image = { x: NUMERAL.imageX, y: 0, width: W - NUMERAL.imageX, height: H };
      return { layout: "numeral", image: hasImage ? image : null, column, align: "left", anchor: "bottom", scrim: { x: 0, y: 0, width: m + NUMERAL.column + 40, height: H }, fade: "side", titleBase: 116, gap };
    }
    case "type-first": {
      const column = { x: m + 20, y: m + 40, width: W - 2 * (m + 20), height: ABOVE_SEAL - (m + 40) };
      return { layout: "type-first", image: null, column, align: "center", anchor: "center", scrim: inflate(column, 48), fade: "flat", titleBase: 136, gap };
    }
  }
}

/** Nombre de crans de place essayés par famille (bandeau d'« editorial », haut des textes de « full-bleed »). */
export const roomSteps = (layout: LayoutId): number =>
  layout === "editorial" ? EDITORIAL_BANDS.length : layout === "full-bleed" ? FULL_BLEED_TOPS.length : 1;

/** Familles qui n'ont pas de sens sans image de fond. */
export const NEEDS_IMAGE: ReadonlySet<LayoutId> = new Set(["editorial", "split", "asymmetric", "full-bleed", "framed", "numeral"]);

export function intersects(a: Box, b: Box): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

export function inside(inner: Box, outer: Box = { x: 0, y: 0, width: W, height: H }): boolean {
  return inner.x >= outer.x - 0.5 && inner.y >= outer.y - 0.5 && inner.x + inner.width <= outer.x + outer.width + 0.5 && inner.y + inner.height <= outer.y + outer.height + 0.5;
}
