import "server-only";
import { Image, loadImage } from "skia-canvas";
import type { CreativeDocument, ImageAsset } from "../../../domain/document/types.ts";
import type { ImageElement } from "../../../domain/elements/types.ts";
import type { Id } from "../../../domain/ids.ts";
import { renderDocumentToCanvas } from "../../../rendering/konva/sceneBuilder.ts";
import { recolorSvg } from "../../../rendering/svgRecolor.ts";
import { imageKey, tintOf } from "../../../rendering/svgImages.ts";
import { faceFor } from "./fontRegistry.ts";
import { prepareServerCanvas } from "./serverCanvas.ts";

// Aperçu raster côté serveur (ADR-001, décision 3) : le document est dessiné par la même scène que l'export
// de l'éditeur (rendering/konva/sceneBuilder.ts), avec Konva sur skia-canvas au lieu du DOM. Polices et images
// sont prêtes avant le dessin ; une ressource manquante arrête l'aperçu (jamais d'image fausse).

/** Octets d'une ressource du document (stockage Here!, ou fichier de test) ; null si elle est introuvable. */
export type AssetBytes = (assetId: Id, asset: ImageAsset) => Promise<Uint8Array | null>;

export class PreviewError extends Error {
  constructor(
    message: string,
    readonly missing: readonly string[],
  ) {
    super(`${message} : ${missing.join(", ")}`);
    this.name = "PreviewError";
  }
}

function checkFonts(document: CreativeDocument): void {
  const missing = new Set<string>();
  for (const element of document.elements) {
    if (element.type !== "text" || element.hidden) continue;
    const { fontFamily, fontWeight, fontStyle } = element.style;
    if (!faceFor(fontFamily, fontWeight, fontStyle)) missing.add(`${fontFamily} ${fontWeight} ${fontStyle}`);
  }
  if (missing.size > 0) throw new PreviewError("Police non disponible", [...missing]);
}

async function loadImages(document: CreativeDocument, bytesOf: AssetBytes): Promise<Map<string, Image>> {
  const images = new Map<string, Image>();
  const missing: string[] = [];
  const elements = document.elements.filter((e): e is ImageElement => e.type === "image" && !e.hidden);
  await Promise.all(
    elements.map(async (element) => {
      const asset = document.assets[element.assetId];
      const key = imageKey(element, asset);
      if (images.has(key)) return;
      const bytes = asset?.kind === "image" ? await bytesOf(element.assetId, asset) : null;
      if (!asset || !bytes) {
        missing.push(element.name?.trim() || element.id);
        return;
      }
      const tint = tintOf(element, asset);
      const source = tint ? Buffer.from(recolorSvg(Buffer.from(bytes).toString("utf8"), tint)) : Buffer.from(bytes);
      try {
        const image = await loadImage(source);
        // La scène lit naturalWidth/naturalHeight, que l'Image de skia-canvas n'a pas.
        Object.defineProperties(image, {
          naturalWidth: { value: image.width },
          naturalHeight: { value: image.height },
        });
        images.set(key, image);
      } catch {
        missing.push(element.name?.trim() || element.id);
      }
    }),
  );
  if (missing.length > 0) throw new PreviewError("Image illisible ou introuvable", missing);
  return images;
}

type SkiaCanvas = {
  readonly width: number;
  readonly height: number;
  toBuffer(format: "png"): Promise<Buffer>;
  getContext(kind: "2d"): { getImageData(x: number, y: number, w: number, h: number): { data: Uint8ClampedArray } };
};

async function draw(document: CreativeDocument, bytesOf: AssetBytes, pixelRatio: number): Promise<SkiaCanvas> {
  prepareServerCanvas();
  checkFonts(document);
  const images = await loadImages(document, bytesOf);
  // skia-canvas fournit Image et Canvas compatibles avec ce que la scène attend du navigateur.
  return renderDocumentToCanvas(document, images as unknown as Map<string, HTMLImageElement>, {
    pixelRatio,
    bleedPx: 0,
    background: "page",
  }) as unknown as SkiaCanvas;
}

/** PNG du document à sa taille (1080 × 1350 pour une carte), fond de page compris. */
export async function renderPreview(document: CreativeDocument, bytesOf: AssetBytes, pixelRatio = 1): Promise<Buffer> {
  return (await draw(document, bytesOf, pixelRatio)).toBuffer("png");
}

export interface Pixels {
  readonly data: Uint8ClampedArray;
  readonly width: number;
  readonly height: number;
}

/** Pixels RGBA du document à sa taille : pour mesurer le contraste sur le rendu réel. */
export async function renderPixels(document: CreativeDocument, bytesOf: AssetBytes): Promise<Pixels> {
  const canvas = await draw(document, bytesOf, 1);
  const { data } = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);
  return { data, width: canvas.width, height: canvas.height };
}
