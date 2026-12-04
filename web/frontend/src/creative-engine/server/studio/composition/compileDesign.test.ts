import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import jsQR from "jsqr";
import QRCode from "qrcode";
import sharp from "sharp";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { ImageAsset } from "../../../domain/document/types.ts";
import type { TextElement } from "../../../domain/elements/types.ts";
import { validateDocument } from "../../../domain/schema/validate.ts";
import { SEAL_ASSET_KEY, STUB_QR_ASSET_KEY, toCardLayout } from "../../../host/guestFields.ts";
import { ANNIVERSAIRE_COPY, ANNIVERSAIRE_LONG, LONG_SAMPLE, MARIAGE, SAMPLE, SPECS } from "../__fixtures__/specs.ts";
import { LAYOUTS, type DesignSpec } from "../contracts.ts";
import { validateSpec } from "../validateSpec.ts";

vi.mock("server-only", () => ({}));
const { balancedLines, compileDesign, compileWithContrast, CompileError } = await import("./compileDesign.ts");
const { renderPreview } = await import("./preview.ts");
const { prepareServerCanvas } = await import("./serverCanvas.ts");
const { intersects, inside, SEAL_ZONE } = await import("./layouts.ts");

// Aperçus de référence du studio V2 (phase 2) : chaque famille × chaque fond de test, compilée puis rendue en
// 1080 × 1350 dans Node. Les contrôles portent sur ce qui doit toujours être vrai (lisibilité mesurée, sceau
// libre, QR relu, aucun texte qui se chevauche) ; STUDIO_SNAPSHOTS=<dossier> écrit les PNG pour les regarder.

const FIXTURES = join(import.meta.dirname, "../__fixtures__");
const QR_URL = "https://here.example/i/apercu";
const OUT = process.env.STUDIO_SNAPSHOTS;

const photo = (name: string): ImageAsset => ({
  kind: "image",
  mimeType: "image/jpeg",
  width: 1080,
  height: 1350,
  source: { type: "local", key: `test/${name}` },
  provenance: "ai",
});

let seal: Buffer;
let stubQr: Buffer;
const bytes = new Map<string, Buffer>();
const bytesOf = async (_id: string, asset: ImageAsset) =>
  asset.source.key === SEAL_ASSET_KEY ? seal : asset.source.key === STUB_QR_ASSET_KEY ? stubQr : (bytes.get(asset.source.key) ?? null);

beforeAll(async () => {
  prepareServerCanvas();
  const qr = await QRCode.toBuffer(QR_URL, { margin: 4, width: 230 });
  seal = await sharp({ create: { width: 260, height: 318, channels: 4, background: "#FFFFFF" } })
    .composite([{ input: qr, top: 15, left: 15 }])
    .png()
    .toBuffer();
  stubQr = await QRCode.toBuffer(QR_URL, { margin: 4, width: 220 });
  for (const name of ["dot", "festival", "anniversaire"]) bytes.set(`test/${name}`, readFileSync(join(FIXTURES, `${name}.jpg`)));
});

const texts = (elements: readonly { type: string }[]) => elements.filter((e): e is TextElement => e.type === "text");

const CASES = LAYOUTS.flatMap((layout) =>
  (layout === "type-first" ? [null] : ["dot", "festival", "anniversaire"]).map((image) => ({ layout, image })),
);

describe("compilation et rendu des six familles", () => {
  it.each(CASES)("$layout sur $image : lisible, sceau libre, QR relu", async ({ layout, image }) => {
    const spec = image === "anniversaire" ? { ...SPECS[layout], copy: ANNIVERSAIRE_COPY } : SPECS[layout];
    const checked = validateSpec(spec, { hasImage: image !== null });
    expect(checked.ok ? [] : checked.problems).toEqual([]);

    const facts = image === "anniversaire" ? ANNIVERSAIRE_LONG : MARIAGE;
    const sample = image === "festival" ? LONG_SAMPLE : SAMPLE;
    const input = { facts, sample, background: image ? photo(image) : null };
    const { document, report } = await compileWithContrast(spec, input, bytesOf);

    expect(validateDocument(document)).toEqual([]);
    expect(toCardLayout(document).ok).toBe(true);
    const all = texts(document.elements);
    // Textes de la colonne : jamais sur le talon de billet (qui a ses propres textes, nom et table de l'invité).
    const column = all.filter((t) => !t.slot && !t.name?.startsWith("Talon"));
    for (const t of all) expect(inside(t), `${t.name} hors de la carte`).toBe(true);
    for (const t of column) expect(intersects(t, SEAL_ZONE), `${t.name} sur le talon`).toBe(false);
    for (const [i, a] of all.entries())
      for (const b of all.slice(i + 1)) expect(intersects(a, b), `${a.name} chevauche ${b.name}`).toBe(false);
    expect(report.checks.filter((c) => !c.passed)).toEqual([]);
    // Faits exacts, jamais réécrits.
    const contents = all.map((t) => t.content).join("\n");
    // Date longue en colonne étroite : coupée avant « à », jamais rétrécie sous le minimum lisible.
    expect(contents.replace(/\n/g, " ")).toContain(facts.dateLine);
    for (const place of facts.placeLines) expect(contents).toContain(place);

    const png = await renderPreview(document, bytesOf);
    const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    expect([info.width, info.height]).toEqual([1080, 1350]);
    expect(jsQR(new Uint8ClampedArray(data), info.width, info.height)?.data).toBe(QR_URL);
    if (OUT) {
      mkdirSync(OUT, { recursive: true });
      writeFileSync(join(OUT, `${layout}-${image ?? "sans-image"}-${report.treatment}.png`), png);
    }
  }, 60_000);
});

describe("garanties du compilateur", () => {
  it("n'utilise pas de voile quand le contraste suffit sans", async () => {
    const { report } = await compileWithContrast(SPECS["type-first"], { facts: MARIAGE, sample: SAMPLE, background: null }, bytesOf);
    expect(report.treatment).toBe("none");
  }, 30_000);

  it("remplace une formule qui invente un nom, garde les faits", () => {
    const spec: DesignSpec = { ...SPECS.centered, copy: { ...SPECS.centered.copy, eyebrow: "Mariage de Fatou" } };
    const document = compileDesign(spec, { facts: MARIAGE, sample: SAMPLE, background: photo("dot") });
    const contents = texts(document.elements).map((t) => t.content);
    expect(contents).not.toContain("Mariage de Fatou");
    expect(contents).toContain("Aïcha\n& Koffi");
  });

  it("n'écrit rien pour un fait absent", () => {
    const facts = { ...MARIAGE, dressCode: null, placeLines: [], rsvpLine: null };
    const document = compileDesign(SPECS.centered, { facts, sample: SAMPLE, background: photo("dot") });
    const names = texts(document.elements).map((t) => t.name);
    expect(names).not.toContain("Lieu");
    expect(names).not.toContain("Tenue");
  });

  it("refuse une spec incohérente, avec la raison", () => {
    const noImage = validateSpec(SPECS["full-bleed"], { hasImage: false });
    expect(noImage.ok).toBe(false);
    const script = validateSpec({ ...SPECS.centered, fonts: { ...SPECS.centered.fonts, text: "Great Vibes" } }, { hasImage: true });
    expect(script.ok ? [] : script.problems).toEqual(["fonts.text : une calligraphie n'est pas lisible pour la date et le lieu"]);
    // Petites formules (24 à 26 px) : ni calligraphie, ni police tout en capitales (« 1er » deviendrait « 1ER »).
    for (const accent of ["Pinyon Script", "Cinzel", "Bebas Neue"]) {
      const small = validateSpec({ ...SPECS.centered, fonts: { ...SPECS.centered.fonts, accent } }, { hasImage: true });
      expect(small.ok ? [] : small.problems).toEqual([expect.stringMatching(/^fonts\.accent : /)]);
    }
    expect(validateSpec({ ...SPECS.centered, fonts: { ...SPECS.centered.fonts, accent: "Anton" } }, { hasImage: true }).ok).toBe(true);
    const unknownFont = validateSpec({ ...SPECS.centered, fonts: { ...SPECS.centered.fonts, title: "Comic Sans MS" } }, { hasImage: true });
    expect(unknownFont.ok).toBe(false);
    const coords = validateSpec({ ...SPECS.centered, layers: [] }, { hasImage: true });
    expect(coords.ok).toBe(false);
  });

  it("répartit un titre long en lignes équilibrées, sans couper un nom composé", () => {
    expect(balancedLines("Les 50 ans de Marie-Christine N'Guessan-Kouadio")).toBe("Les 50 ans\nde Marie-Christine\nN'Guessan-Kouadio");
    // Banc V2b : « Soirée / jazz avec le / Quartet Lagune » laissait « le » en fin de ligne.
    expect(balancedLines("Soirée jazz avec le Quartet Lagune")).toBe("Soirée jazz\navec le Quartet Lagune");
    expect(balancedLines("Retrouvailles de la promo 2007 du Lycée Classique")).toBe("Retrouvailles\nde la promo 2007\ndu Lycée Classique");
    expect(balancedLines("Aïcha\n& Koffi")).toBe("Aïcha\n& Koffi");
    expect(balancedLines("Gala")).toBe("Gala");
  });

  it("refuse une police qui ne sait pas écrire un caractère de la carte", () => {
    const facts = { ...MARIAGE, title: "Mariage de Cœur & Joël" };
    const spec: DesignSpec = { ...SPECS.centered, fonts: { ...SPECS.centered.fonts, title: "Italiana" } };
    expect(() => compileDesign(spec, { facts, sample: SAMPLE, background: photo("dot") })).toThrow(/Italiana ne sait pas écrire « œ »/);
  });

  it("editorial cède de la hauteur de bandeau plutôt que de refuser une carte bien remplie (banc V2b)", () => {
    // Lieu sur quatre lignes, tenue et réponse : trop pour la colonne sous un bandeau de 560 px.
    const facts = { ...MARIAGE, title: "Retrouvailles de la promo 2007 du Lycée Classique", placeLines: ["Le Wafou, salle des fêtes", "Boulevard de Marseille", "Zone 4, Marcory", "Abidjan"] };
    const spec: DesignSpec = { ...SPECS.editorial, params: { ...SPECS.editorial.params, density: "balanced", titleScale: 1.2 } };
    const doc = compileDesign(spec, { facts, sample: SAMPLE, background: photo("dot") });
    const image = doc.elements.find((e) => e.name === "Illustration")!;
    expect(image.height).toBeLessThan(560);
    for (const t of texts(doc.elements).filter((e) => !e.slot && !e.name?.startsWith("Talon"))) {
      expect(t.y).toBeGreaterThanOrEqual(image.height);
      expect(intersects(t, SEAL_ZONE)).toBe(false);
    }
  });

  it("signale des textes qui ne tiennent pas plutôt que de les couper", () => {
    const facts = { ...MARIAGE, placeLines: ["Un lieu au nom extraordinairement long ".repeat(6), "Une adresse ".repeat(12)] };
    expect(() => compileDesign({ ...SPECS["full-bleed"], params: { ...SPECS["full-bleed"].params, density: "airy" } }, { facts, sample: SAMPLE, background: photo("dot") })).toThrow(CompileError);
  });
});
