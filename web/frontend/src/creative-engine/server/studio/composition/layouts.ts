import { CANVAS, QR_BOX, qrPosition, QR_SPOT } from "@/lib/card/layout";
import type { Box, DesignSpec, LayoutId } from "../contracts.ts";

// Familles de mise en page du studio V2 (spécification § 8) : des fonctions déterministes. Le LLM choisit la
// famille et ses paramètres ; ici, le code place l'image, la colonne de texte et la zone du traitement.
// Toutes respectent la place du sceau Here! (en bas à droite, ADR-001 : le QR ne bouge pas en V2 initiale).

const { width: W, height: H } = CANVAS;

/** Sceau, plus une marge : aucun texte n'y entre. */
const seal = qrPosition(QR_SPOT);
export const SEAL_ZONE: Box = { x: seal.left - 24, y: seal.top - 24, width: W - seal.left + 24, height: H - seal.top + 24 };
export const SEAL_BOX: Box = { x: seal.left, y: seal.top, width: QR_BOX.width, height: QR_BOX.height };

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
  /** Sens du dégradé : vers le bas (opaque en bas), vers le haut (opaque en haut) ou uniforme. */
  readonly fade: "down" | "up" | "band" | "flat";
  /** Taille de base du titre, avant `titleScale`. */
  readonly titleBase: number;
  /** Multiplicateur des espaces entre blocs. */
  readonly gap: number;
}

const MARGIN = { airy: 96, balanced: 80, dense: 64 } as const;
const GAP = { airy: 1.3, balanced: 1, dense: 0.8 } as const;

/** Bord gauche de la zone du sceau : une colonne qui descend jusqu'en bas doit rester à sa gauche. */
const LEFT_OF_SEAL = SEAL_ZONE.x - 24;
/** Bas d'une colonne pleine largeur : au-dessus du sceau. */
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
export const EDITORIAL_BANDS = [560, 480, 400] as const;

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
      const column = { x: m, y: band + 48, width: LEFT_OF_SEAL - m, height: H - m - band - 48 };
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
        const column = { x: m, y: m, width: half - 2 * m + 24, height: H - 2 * m };
        return { layout: "split", image: hasImage ? { x: half, y: 0, width: half, height: H } : null, column, align: "left", anchor: "center", scrim: { x: 0, y: 0, width: half, height: H }, fade: "flat", titleBase: 80, gap };
      }
      const column = { x: half + m - 24, y: m, width: half - 2 * m + 24, height: ABOVE_SEAL - m };
      return { layout: "split", image: hasImage ? { x: 0, y: 0, width: half, height: H } : null, column, align: "left", anchor: "center", scrim: { x: half, y: 0, width: half, height: H }, fade: "flat", titleBase: 80, gap };
    }
    case "asymmetric": {
      const column = { x: m, y: m, width: 640, height: 860 };
      return { layout: "asymmetric", image: hasImage ? full : null, column, align: "left", anchor: "top", scrim: { x: 0, y: 0, width: W, height: 1000 }, fade: "up", titleBase: 124, gap };
    }
    case "full-bleed": {
      const top = 460;
      const column = { x: m, y: top + 60, width: LEFT_OF_SEAL - m, height: H - m - top - 60 };
      return { layout: "full-bleed", image: hasImage ? full : null, column, align: "left", anchor: "bottom", scrim: { x: 0, y: top - 80, width: W, height: H - top + 80 }, fade: "down", titleBase: 96, gap };
    }
    case "type-first": {
      const column = { x: m + 20, y: m + 40, width: W - 2 * (m + 20), height: ABOVE_SEAL - (m + 40) };
      return { layout: "type-first", image: null, column, align: "center", anchor: "center", scrim: inflate(column, 48), fade: "flat", titleBase: 136, gap };
    }
  }
}

/** Nombre de crans de place essayés par famille (seul le bandeau d'« editorial » peut céder de la hauteur). */
export const roomSteps = (layout: LayoutId): number => (layout === "editorial" ? EDITORIAL_BANDS.length : 1);

/** Familles qui n'ont pas de sens sans image de fond. */
export const NEEDS_IMAGE: ReadonlySet<LayoutId> = new Set(["editorial", "split", "asymmetric", "full-bleed"]);

export function intersects(a: Box, b: Box): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

export function inside(inner: Box, outer: Box = { x: 0, y: 0, width: W, height: H }): boolean {
  return inner.x >= outer.x - 0.5 && inner.y >= outer.y - 0.5 && inner.x + inner.width <= outer.x + outer.width + 0.5 && inner.y + inner.height <= outer.y + outer.height + 0.5;
}
