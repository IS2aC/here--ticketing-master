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

/** Contenu du QR lu sur l'image (PNG ou JPEG), ou null. */
export async function readQr(bytes: Uint8Array): Promise<string | null> {
  const image = await loadImage(Buffer.from(bytes));
  const canvas = new Canvas(image.width, image.height);
  const context = canvas.getContext("2d");
  context.drawImage(image, 0, 0);
  const { data } = context.getImageData(0, 0, image.width, image.height);
  return jsQR(new Uint8ClampedArray(data.buffer, data.byteOffset, data.byteLength), image.width, image.height)?.data ?? null;
}

export async function dimensions(bytes: Uint8Array): Promise<{ width: number; height: number }> {
  const image = await loadImage(Buffer.from(bytes));
  return { width: image.width, height: image.height };
}
