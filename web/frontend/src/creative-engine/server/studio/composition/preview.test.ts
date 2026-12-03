import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import jsQR from "jsqr";
import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";
import type { ImageAsset } from "../../../domain/document/types.ts";
import { SEAL_ASSET_KEY } from "../../../host/guestFields.ts";
import { composeOnImage } from "../../../host/proposals/aiCard.ts";
import type { CardFacts } from "../../../host/proposals/charter.ts";

vi.mock("server-only", () => ({}));
const { renderPreview, PreviewError } = await import("./preview.ts");
const { prepareServerCanvas } = await import("./serverCanvas.ts");

// Aperçu côté serveur (ADR-001, décision 3) : une carte V1 complète, dessinée par la scène de l'éditeur dans Node.
// PREVIEW_OUT=<dossier> écrit les PNG pour les regarder.

const FACTS: CardFacts = {
  type: "mariage",
  title: "Mariage d'Aïcha & Koffi",
  dateLine: "Samedi 20 mars 2027 à 15 h",
  placeLines: ["Église Saint-Paul du Plateau", "Abidjan"],
  dressCode: "blanc et or",
  theme: null,
  colors: ["#C9A24A", "#0B0B0B"],
  rsvpLine: null,
  description: null,
};
const SAMPLE = { name: "Marie-Josée Kouassi-N'Guessan", table: "Table 4 · Famille" };

const illustration: ImageAsset = {
  kind: "image",
  mimeType: "image/png",
  width: 1080,
  height: 1350,
  source: { type: "local", key: "test/illustration" },
  provenance: "ai",
};

/** Illustration de test : dégradé chaud, des « feuillages » sur les bords. */
async function illustrationBytes(): Promise<Buffer> {
  const leaves = Array.from({ length: 40 }, (_, i) => {
    const x = (i * 97) % 1080;
    const y = i % 2 ? (i * 53) % 220 : 1350 - ((i * 41) % 260);
    return `<ellipse cx="${x}" cy="${y}" rx="70" ry="28" fill="#3E5B3A" transform="rotate(${i * 23} ${x} ${y})"/>`;
  }).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350">
    <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F4E4C8"/><stop offset="1" stop-color="#C9A24A"/></linearGradient></defs>
    <rect width="1080" height="1350" fill="url(#g)"/>${leaves}</svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

/** Sceau de test : le QR d'exemple sur blanc, à la taille du sceau. */
async function sealBytes(): Promise<Buffer> {
  const QRCode = (await import("qrcode")).default;
  const qr = await QRCode.toBuffer("https://here.example/i/apercu", { margin: 4, width: 230 });
  return sharp({ create: { width: 260, height: 318, channels: 4, background: "#FFFFFF" } })
    .composite([{ input: qr, top: 15, left: 15 }])
    .png()
    .toBuffer();
}

describe("aperçu raster côté serveur", () => {
  it("dessine une carte V1 complète en 1080 × 1350, textes et sceau compris", async () => {
    // La composition mesure les textes : le mesureur serveur doit être en place avant.
    prepareServerCanvas();
    const doc = composeOnImage(illustration, FACTS, SAMPLE);
    const [art, seal] = await Promise.all([illustrationBytes(), sealBytes()]);
    const png = await renderPreview(doc, async (_id, asset) =>
      asset.source.key === SEAL_ASSET_KEY ? seal : asset.source.key === "test/illustration" ? art : null,
    );
    const out = process.env.PREVIEW_OUT;
    if (out) {
      mkdirSync(out, { recursive: true });
      writeFileSync(join(out, "carte-v1-serveur.png"), png);
    }

    const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    expect([info.width, info.height]).toEqual([1080, 1350]);
    // Le sceau est bien posé : son QR se relit sur la carte entière.
    expect(jsQR(new Uint8ClampedArray(data), info.width, info.height)?.data).toBe("https://here.example/i/apercu");
    // Le voile est dessiné : le centre de la carte est presque blanc, pas la couleur de l'illustration.
    const at = (x: number, y: number) => Array.from(data.subarray((y * info.width + x) * 4, (y * info.width + x) * 4 + 3));
    expect(Math.min(...at(140, 600))).toBeGreaterThan(220);
  }, 30_000);

  it("refuse de dessiner avec une image introuvable", async () => {
    const doc = composeOnImage(illustration, FACTS, SAMPLE);
    await expect(renderPreview(doc, async () => null)).rejects.toBeInstanceOf(PreviewError);
  });
});
