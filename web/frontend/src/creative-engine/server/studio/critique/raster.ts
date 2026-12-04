import "server-only";
import jsQR from "jsqr";
import { Canvas, loadImage } from "skia-canvas";

// Opérations sur l'aperçu PNG, sans sharp (dépendance de développement seulement) : skia-canvas est déjà
// embarqué pour le rendu serveur.

/** Image réduite à `width` px de large, en JPEG : ce que WhatsApp montre, et ce que voit le critique. */
export async function toJpeg(png: Uint8Array, width: number, quality: number): Promise<Buffer> {
  const image = await loadImage(Buffer.from(png));
  const height = Math.round((image.height * width) / image.width);
  const canvas = new Canvas(width, height);
  canvas.getContext("2d").drawImage(image, 0, 0, width, height);
  return canvas.toBuffer("jpeg", { quality });
}

/** Zone en fractions de l'image (0 à 1), pour lire une image quelle que soit sa taille. */
export interface Region {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Contenu du QR lu sur l'image (PNG ou JPEG), ou dans `region` seulement ; null s'il ne se lit pas. */
export async function readQr(bytes: Uint8Array, region?: Region): Promise<string | null> {
  const image = await loadImage(Buffer.from(bytes));
  const x = Math.round((region?.x ?? 0) * image.width);
  const y = Math.round((region?.y ?? 0) * image.height);
  const width = Math.round((region?.width ?? 1) * image.width);
  const height = Math.round((region?.height ?? 1) * image.height);
  const canvas = new Canvas(width, height);
  const context = canvas.getContext("2d");
  context.drawImage(image, x, y, width, height, 0, 0, width, height);
  const { data } = context.getImageData(0, 0, width, height);
  return jsQR(new Uint8ClampedArray(data.buffer, data.byteOffset, data.byteLength), width, height)?.data ?? null;
}

export async function dimensions(bytes: Uint8Array): Promise<{ width: number; height: number }> {
  const image = await loadImage(Buffer.from(bytes));
  return { width: image.width, height: image.height };
}
