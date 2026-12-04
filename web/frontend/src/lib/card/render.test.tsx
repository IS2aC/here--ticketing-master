import jsQR from "jsqr";
import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";
import type { CardLayout } from "./layout";

vi.mock("server-only", () => ({}));
import { CARD_HEIGHT, CARD_WIDTH, renderCard, type CardData } from "./render";

// Invariant de Creative Engine V2 (docs/here-creative-engine-v2/AUDIT.md) : le QR code de la carte d'un invité,
// telle que Satori la dessine, se relit sur la carte entière, et encore après la réduction et la compression
// JPEG que subit une image sur WhatsApp.

const TOKEN_URL = "https://here.example/i/Xk3v9QpL0aZ7bT2mN8cR4yW6eH1uJ5sD";

/** Décor chargé : bandes de couleurs vives jusque sous le sceau, comme une illustration IA plein cadre. */
async function busyDecor(): Promise<string> {
  const stripes = Array.from({ length: 27 }, (_, i) => {
    const hue = (i * 47) % 360;
    return `<rect x="0" y="${i * 50}" width="${CARD_WIDTH}" height="50" fill="hsl(${hue},80%,${i % 2 ? 30 : 60}%)"/>`;
  }).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_WIDTH}" height="${CARD_HEIGHT}">${stripes}</svg>`;
  const png = await sharp(Buffer.from(svg)).png().toBuffer();
  return `data:image/png;base64,${png.toString("base64")}`;
}

const LAYOUT: CardLayout = {
  name: { x: 540, y: 760, size: 54, width: 760, color: "#1F1F1F", font: "serif", bold: true },
  table: { x: 540, y: 830, size: 28, width: 760, color: "#4A4A4A", font: "sans", bold: false },
  qr: "bas-droite",
};

async function card(layout: CardLayout): Promise<Buffer> {
  const data: CardData = {
    type: "mariage",
    title: "Mariage d'Aïcha & Koffi",
    startsAt: "2027-03-20T15:00:00Z",
    durationMinutes: null,
    locationName: "Sofitel Abidjan Hôtel Ivoire",
    locationAddress: "Boulevard Hassan II, Cocody",
    dressCode: null,
    guestName: "Marie-Josée Kouassi-N'Guessan",
    category: "VIP",
    seat: "Table 12",
    seats: 2,
    code: "HX7K2P",
    qrValue: TOKEN_URL,
    background: await busyDecor(),
    layout,
  };
  return Buffer.from(await (await renderCard(data)).arrayBuffer());
}

async function decode(image: Buffer): Promise<string | null> {
  const { data, info } = await sharp(image).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return jsQR(new Uint8ClampedArray(data), info.width, info.height)?.data ?? null;
}

describe("QR code de la carte d'un invité (Satori)", () => {
  it.each([
    { name: "QR classique", style: null },
    { name: "QR stylisé, points ronds", style: { dots: "ronds", corners: "arrondis", color: "#7A5A1E" } as const },
    { name: "talon de billet", style: null, frame: "talon" as const },
    { name: "talon de billet, points ronds", style: { dots: "ronds", corners: "arrondis", color: "#7A5A1E" } as const, frame: "talon" as const },
  ])("$name : se relit sur la carte entière, puis réduite et compressée", async ({ style, frame }) => {
    const png = await card({ ...LAYOUT, qr_style: style, ...(frame ? { qr_frame: frame } : {}) });
    const { width, height } = await sharp(png).metadata();
    expect([width, height]).toEqual([CARD_WIDTH, CARD_HEIGHT]);
    expect(await decode(png)).toBe(TOKEN_URL);

    const whatsapp = await sharp(png).resize({ width: 720 }).jpeg({ quality: 60 }).toBuffer();
    expect(await decode(whatsapp)).toBe(TOKEN_URL);
  }, 30_000);
});

describe("billet à souche des modèles intégrés (ADR-007)", () => {
  it.each(["mariage", "funerailles", "anniversaire", "seminaire", "concert_prive"] as const)(
    "%s : le QR se relit après la compression WhatsApp",
    async (type) => {
      const data = {
        type,
        title: "Mariage d'Aïcha & Koffi",
        startsAt: "2027-03-20T15:00:00Z",
        durationMinutes: null,
        locationName: "Sofitel Abidjan Hôtel Ivoire",
        locationAddress: "Boulevard Hassan II, Cocody",
        dressCode: null,
        guestName: "Marie-Josée Kouassi-N'Guessan",
        category: "VIP",
        seat: "Table 12",
        seats: 2,
        code: "HX7K2P",
        qrValue: TOKEN_URL,
        background: null,
        layout: null,
      } as unknown as CardData;
      const png = Buffer.from(await (await renderCard(data)).arrayBuffer());
      const whatsapp = await sharp(png).resize({ width: 720 }).jpeg({ quality: 60 }).toBuffer();
      expect(await decode(whatsapp)).toBe(TOKEN_URL);
    },
    30_000,
  );
});
