import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import jsQR from "jsqr";
import QRCode from "qrcode";
import sharp from "sharp";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { validateDocument } from "../../domain/schema/validate.ts";
import { toCardLayout } from "../../host/guestFields.ts";
import { MARIAGE, SAMPLE, SPECS } from "./__fixtures__/specs.ts";
import type { StructuredModel, StructuredRequest } from "./agents/structuredModel.ts";
import type { Concept } from "./contracts.ts";
import type { Budget, CreativeBrief } from "./policy.ts";

vi.mock("server-only", () => ({}));
const { designCards } = await import("./pipeline.ts");

// Chaîne complète du studio V2 avec des fournisseurs simulés (spécification § 14, phase 3) : aucun appel réseau,
// les « images générées » sont les photos de test. STUDIO_SNAPSHOTS=<dossier> écrit les aperçus.

const FIXTURES = join(import.meta.dirname, "__fixtures__");
const QR_URL = "https://here.example/i/apercu";
const OUT = process.env.STUDIO_SNAPSHOTS;

const concept = (id: string, layout: Concept["layout"]): Concept => ({
  id,
  name: id,
  rationale: "Concept de test, distinct des autres par sa mise en page.",
  styleIds: ["art-direction/quiet-luxury"],
  layout,
  palette: ["#111111", "#C9A24A"],
  visualMotif: "Matière et lumière",
  mood: ["élégant"],
});

const PROMPT = { prompt: "Tissage kente en gros plan, fils dorés, lumière rasante, profondeur douce, matière noble." };

function fakeModel(answers: Partial<Record<StructuredRequest<unknown>["role"], unknown[]>>): StructuredModel & { calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    async complete<T>(request: StructuredRequest<T>, budget: Budget): Promise<T> {
      budget.reserve("llm");
      calls.push(request.role);
      const next = answers[request.role]?.shift();
      if (next === undefined) throw new Error(`pas de réponse pour ${request.role}`);
      return request.schema.parse(next);
    },
  };
}

let seal: Buffer;
const photos = ["dot", "festival", "anniversaire"].map((name) => readFileSync(join(FIXTURES, `${name}.jpg`)));

function ports(model: StructuredModel) {
  const prompts: string[] = [];
  let next = 0;
  return {
    prompts,
    ports: {
      model,
      images: {
        sizes: ["4:5", "1:1", "9:16", "3:2"],
        async generate({ prompt }: { prompt: string }, budget: Budget) {
          budget.reserve("image");
          prompts.push(prompt);
          return { bytes: photos[next++ % photos.length]!, mimeType: "image/jpeg" as const };
        },
      },
      seal: async () => seal,
      measure: async (bytes: Uint8Array) => {
        const { width, height } = await sharp(bytes).metadata();
        return { width: width!, height: height! };
      },
    },
  };
}

const brief = (overrides: Partial<CreativeBrief> = {}): CreativeBrief => ({
  eventId: "evt-1",
  facts: MARIAGE,
  intent: "Pagne kente et or, chic.",
  mode: "studio",
  portrait: false,
  ...overrides,
});

beforeAll(async () => {
  const qr = await QRCode.toBuffer(QR_URL, { margin: 4, width: 230 });
  seal = await sharp({ create: { width: 260, height: 318, channels: 4, background: "#FFFFFF" } }).composite([{ input: qr, top: 15, left: 15 }]).png().toBuffer();
});

describe("chaîne du studio V2 (fournisseurs simulés)", () => {
  it("trois concepts, trois cartes lisibles et éditables, dans le budget", async () => {
    const model = fakeModel({
      "art-director": [{ concepts: [concept("plein-cadre", "full-bleed"), concept("magazine", "editorial"), concept("lettre", "type-first")] }],
      "design-planner": [
        { ...SPECS["full-bleed"], conceptId: "plein-cadre" },
        { ...SPECS.editorial, conceptId: "magazine" },
        { ...SPECS["type-first"], conceptId: "lettre" },
      ],
      "prompt-architect": [PROMPT, PROMPT],
    });
    const { ports: p, prompts } = ports(model);
    const result = await designCards(brief(), SAMPLE, p);

    expect(result.failures).toEqual([]);
    expect(result.status).toBe("completed");
    expect(result.candidates.map((c) => c.concept.id)).toEqual(["plein-cadre", "magazine", "lettre"]);
    // Direction + 3 plans + 2 prompts (la carte typographique n'a pas d'image).
    expect(result.usage).toEqual({ llm: 6, images: 2 });
    expect(prompts).toHaveLength(2);
    expect(prompts[1]).not.toMatch(/Zone calme/); // editorial : aucun texte sur l'image

    for (const candidate of result.candidates) {
      expect(validateDocument(candidate.document)).toEqual([]);
      expect(toCardLayout(candidate.document).ok).toBe(true);
      expect(candidate.report.passed).toBe(true);
      const { data, info } = await sharp(candidate.preview).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      expect([info.width, info.height]).toEqual([1080, 1350]);
      expect(jsQR(new Uint8ClampedArray(data), info.width, info.height)?.data).toBe(QR_URL);
      if (OUT) {
        mkdirSync(OUT, { recursive: true });
        writeFileSync(join(OUT, `chaine-${candidate.concept.id}.png`), candidate.preview);
      }
    }
  }, 60_000);

  it("demande au Design Planner une réparation quand le compilateur refuse la spec", async () => {
    // Italiana n'a pas « œ » : le compilateur refuse la police du titre, le Design Planner en reçoit la raison.
    const italiana = { ...SPECS["full-bleed"], conceptId: "plein-cadre", fonts: { ...SPECS["full-bleed"].fonts, title: "Italiana" } };
    const model = fakeModel({
      "art-director": [{ concepts: [concept("plein-cadre", "full-bleed")] }],
      "design-planner": [italiana, { ...SPECS["full-bleed"], conceptId: "plein-cadre" }],
      "prompt-architect": [PROMPT],
    });
    const facts = { ...MARIAGE, title: "Les noces de cœur d'Aïcha & Koffi" };
    const result = await designCards(brief({ facts, mode: "express" }), SAMPLE, ports(model).ports);
    expect(result.failures).toEqual([]);
    expect(model.calls).toEqual(["art-director", "design-planner", "prompt-architect", "design-planner"]);
    expect(result.candidates[0]?.spec.fonts.title).toBe(SPECS["full-bleed"].fonts.title);
  }, 60_000);

  it("un concept qui échoue n'empêche pas les autres", async () => {
    const model = fakeModel({
      "art-director": [{ concepts: [concept("casse", "full-bleed"), concept("lettre", "type-first")] }],
      "design-planner": [{ nope: true }, { ...SPECS["type-first"], conceptId: "lettre" }],
    });
    const result = await designCards(brief(), SAMPLE, ports(model).ports);
    expect(result.status).toBe("completed");
    expect(result.candidates.map((c) => c.concept.id)).toEqual(["lettre"]);
    expect(result.failures).toMatchObject([{ conceptId: "casse", stage: "planning" }]);
  }, 60_000);

  it("s'arrête au plafond d'appels et garde ce qui est fait", async () => {
    // Express : 4 appels LLM. Direction (1) + plan (1) + prompt (1) = 3 ; la réparation du 2e concept n'existe pas en express.
    const model = fakeModel({
      "art-director": [{ concepts: [concept("plein-cadre", "full-bleed")] }],
      "design-planner": [{ ...SPECS["full-bleed"], conceptId: "plein-cadre" }],
      "prompt-architect": [PROMPT],
    });
    const result = await designCards(brief({ mode: "express" }), SAMPLE, ports(model).ports);
    expect(result.usage.llm).toBeLessThanOrEqual(4);
    expect(result.usage.images).toBeLessThanOrEqual(1);
    expect(result.candidates).toHaveLength(1);
  }, 60_000);

  it("hommage avec portrait : refusé par la politique, la V1 prend le relais, aucun appel", async () => {
    const model = fakeModel({});
    const result = await designCards(brief({ facts: { ...MARIAGE, type: "funerailles" }, portrait: true }), SAMPLE, ports(model).ports);
    expect(result.status).toBe("unsupported");
    expect(model.calls).toEqual([]);
  });

  it("hommage sans portrait : chaque prompt d'image interdit toute personne", async () => {
    const model = fakeModel({
      "art-director": [{ concepts: [concept("aube", "full-bleed")] }],
      "design-planner": [{ ...SPECS["full-bleed"], conceptId: "aube" }],
      "prompt-architect": [{ prompt: "Lys blancs dans une lumière d'aube, tons doux et clairs, grande sobriété, profondeur légère." }],
    });
    const { ports: p, prompts } = ports(model);
    await designCards(brief({ facts: { ...MARIAGE, type: "funerailles" }, mode: "express" }), SAMPLE, p);
    expect(prompts[0]).toContain("Aucun personnage, aucun visage, aucune silhouette.");
  }, 60_000);

  it("une annulation arrête tout", async () => {
    const controller = new AbortController();
    const model: StructuredModel = {
      async complete() {
        controller.abort();
        throw new Error("annulé");
      },
    };
    await expect(designCards(brief(), SAMPLE, ports(model).ports, controller.signal)).rejects.toThrow();
  });
});
