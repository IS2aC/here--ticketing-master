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
import type { Concept, Critique, RepairOp } from "./contracts.ts";
import type { Budget, CreativeBrief } from "./policy.ts";

vi.mock("server-only", () => ({}));
const { designCards } = await import("./pipeline.ts");

// Chaîne complète du studio V2 avec des fournisseurs simulés (spécification § 14, phases 3 et 4) : aucun appel
// réseau, les « images générées » sont les photos de test. STUDIO_SNAPSHOTS=<dossier> écrit les aperçus.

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

/** Critique dont toutes les notes valent `score`, avec au plus un défaut corrigé par `repair`. */
const critique = (score: number, repair: RepairOp | null = null, severity: "minor" | "major" = "major"): Critique => ({
  scores: { direction: score, composition: score, typography: score, originality: score, palette: score, premium: score, brief: score },
  issues: repair ? [{ category: "typography", severity, observable: true, explanation: "Défaut observable de test.", repair }] : [],
  confidence: 0.8,
  summary: "Critique de test.",
});

type Role = StructuredRequest<unknown>["role"];

function fakeModel(answers: Partial<Record<Role, unknown[]>>): StructuredModel & { calls: Role[]; requests: StructuredRequest<unknown>[] } {
  const calls: Role[] = [];
  const requests: StructuredRequest<unknown>[] = [];
  return {
    calls,
    requests,
    async complete<T>(request: StructuredRequest<T>, budget: Budget): Promise<T> {
      budget.reserve("llm");
      calls.push(request.role);
      requests.push(request as StructuredRequest<unknown>);
      const next = answers[request.role]?.shift();
      if (next === undefined) throw new Error(`pas de réponse pour ${request.role}`);
      return request.schema.parse(next);
    },
  };
}

let seal: Buffer;
let sealWithoutQr: Buffer;
const photos = ["dot", "festival", "anniversaire"].map((name) => readFileSync(join(FIXTURES, `${name}.jpg`)));

function ports(model: StructuredModel, options: { noQr?: boolean } = {}) {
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
      seal: async () => (options.noQr ? sealWithoutQr : seal),
      sealQr: QR_URL,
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
  // Une piste typographique est demandée : les concepts « lettre » (type-first, sans image) sont permis.
  intent: "Pagne kente et or, chic ; une version typographique me plairait aussi.",
  mode: "studio",
  portrait: false,
  ...overrides,
});

const plan = (id: string, layout: keyof typeof SPECS = "full-bleed") => ({ ...SPECS[layout], conceptId: id });

beforeAll(async () => {
  const qr = await QRCode.toBuffer(QR_URL, { margin: 4, width: 230 });
  const blank = () => sharp({ create: { width: 260, height: 318, channels: 4, background: "#FFFFFF" } });
  seal = await blank().composite([{ input: qr, top: 15, left: 15 }]).png().toBuffer();
  sealWithoutQr = await blank().png().toBuffer();
});

describe("chaîne du studio V2 (fournisseurs simulés)", () => {
  it("trois concepts : trois cartes valides, éditables, classées par le critique", async () => {
    const model = fakeModel({
      "art-director": [{ concepts: [concept("plein-cadre", "full-bleed"), concept("magazine", "editorial"), concept("lettre", "type-first")] }],
      "design-planner": [plan("plein-cadre"), plan("magazine", "editorial"), plan("lettre", "type-first")],
      "prompt-architect": [PROMPT, PROMPT],
      "art-critic": [critique(8.2), critique(9), critique(8.5)],
    });
    const { ports: p, prompts } = ports(model);
    const result = await designCards(brief(), SAMPLE, p);

    expect(result.failures).toEqual([]);
    expect(result.status).toBe("completed");
    expect(result.quality).toBe("ok");
    expect(result.candidates.map((c) => c.concept.id)).toEqual(["magazine", "lettre", "plein-cadre"]);
    // Direction + 3 plans + 2 prompts (la carte typographique n'a pas d'image) + 3 critiques.
    expect(result.usage).toEqual({ llm: 9, images: 2 });
    expect(prompts[1]).not.toMatch(/Zone calme/); // editorial : aucun texte sur l'image

    // Le critique reçoit l'aperçu en JPEG, et ni le titre ni le lieu.
    const critic = model.requests.find((r) => r.role === "art-critic")!;
    expect(critic.images?.[0]?.mimeType).toBe("image/jpeg");
    expect(critic.user).not.toContain("Aïcha");
    expect(critic.user).not.toContain("Saint-Paul");

    for (const candidate of result.candidates) {
      expect(validateDocument(candidate.document)).toEqual([]);
      expect(toCardLayout(candidate.document).ok).toBe(true);
      expect(candidate.technical.passed).toBe(true);
      const { data, info } = await sharp(candidate.preview).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      expect([info.width, info.height]).toEqual([1080, 1350]);
      expect(jsQR(new Uint8ClampedArray(data), info.width, info.height)?.data).toBe(QR_URL);
      if (OUT) {
        mkdirSync(OUT, { recursive: true });
        writeFileSync(join(OUT, `chaine-${candidate.concept.id}.png`), candidate.preview);
      }
    }
  }, 90_000);

  it("corrige une carte notée sous le seuil, sans refaire l'image pour un défaut typographique", async () => {
    const model = fakeModel({
      "art-director": [{ concepts: [concept("plein-cadre", "full-bleed")] }],
      "design-planner": [plan("plein-cadre")],
      "prompt-architect": [PROMPT],
      "art-critic": [critique(6.5, { op: "set-font", target: "title", value: "Cinzel" }), critique(8.4)],
    });
    const result = await designCards(brief(), SAMPLE, ports(model).ports);
    const [card] = result.candidates;
    expect(card?.spec.fonts.title).toBe("Cinzel");
    expect(card?.version).toBe(1);
    expect(card?.versions).toBe(2);
    expect(card?.repairs).toEqual([{ op: "set-font", target: "title", value: "Cinzel" }]);
    expect(result.usage).toEqual({ llm: 5, images: 1 });
    expect(result.quality).toBe("ok");
  }, 90_000);

  it("garde la meilleure version, pas la dernière", async () => {
    const model = fakeModel({
      "art-director": [{ concepts: [concept("plein-cadre", "full-bleed")] }],
      "design-planner": [plan("plein-cadre")],
      "prompt-architect": [PROMPT],
      "art-critic": [critique(7.5, { op: "set-density", target: null, value: "dense" }), critique(6)],
    });
    const result = await designCards(brief(), SAMPLE, ports(model).ports);
    expect(result.candidates[0]?.version).toBe(0);
    expect(result.candidates[0]?.spec.params.density).toBe(SPECS["full-bleed"].params.density);
    expect(result.quality).toBe("below-threshold");
  }, 90_000);

  it("refait seulement l'image quand le critique le demande, avec sa correction", async () => {
    const model = fakeModel({
      "art-director": [{ concepts: [concept("plein-cadre", "full-bleed")] }],
      "design-planner": [plan("plein-cadre")],
      "prompt-architect": [PROMPT, PROMPT],
      "art-critic": [critique(6, { op: "regenerate-image", target: null, value: "Le motif passe sous le titre." }), critique(8.1)],
    });
    const { ports: p, prompts } = ports(model);
    const result = await designCards(brief(), SAMPLE, p);
    expect(prompts).toHaveLength(2);
    const second = model.requests.filter((r) => r.role === "prompt-architect")[1]!;
    expect(JSON.parse(second.user).correction_demandee_par_le_critique).toBe("Le motif passe sous le titre.");
    expect(result.candidates[0]?.version).toBe(1);
    expect([...result.candidates[0]!.files.keys()]).toEqual([`studio/plein-cadre/${SPECS["full-bleed"].assets[0]!.id}-1`]);
  }, 90_000);

  it("express : critique, mais aucune correction par l'IA", async () => {
    const model = fakeModel({
      "art-director": [{ concepts: [concept("plein-cadre", "full-bleed")] }],
      "design-planner": [plan("plein-cadre")],
      "prompt-architect": [PROMPT],
      "art-critic": [critique(6, { op: "set-font", target: "title", value: "Cinzel" })],
    });
    const result = await designCards(brief({ mode: "express" }), SAMPLE, ports(model).ports);
    expect(model.calls).toEqual(["art-director", "design-planner", "prompt-architect", "art-critic"]);
    expect(result.quality).toBe("below-threshold");
    expect(result.candidates).toHaveLength(1);
  }, 90_000);

  it("un défaut mineur ou de goût ne déclenche pas de correction", async () => {
    const model = fakeModel({
      "art-director": [{ concepts: [concept("plein-cadre", "full-bleed")] }],
      "design-planner": [plan("plein-cadre")],
      "prompt-architect": [PROMPT],
      "art-critic": [critique(7, { op: "set-font", target: "title", value: "Cinzel" }, "minor")],
    });
    const result = await designCards(brief(), SAMPLE, ports(model).ports);
    expect(model.calls.filter((c) => c === "art-critic")).toHaveLength(1);
    expect(result.candidates[0]?.versions).toBe(1);
  }, 90_000);

  it("une correction invalide est écartée et notée, la carte reste", async () => {
    const model = fakeModel({
      "art-director": [{ concepts: [concept("plein-cadre", "full-bleed")] }],
      "design-planner": [plan("plein-cadre")],
      "prompt-architect": [PROMPT],
      "art-critic": [critique(6, { op: "set-font", target: "text", value: "Great Vibes" })],
    });
    const result = await designCards(brief(), SAMPLE, ports(model).ports);
    expect(result.candidates).toHaveLength(1);
    expect(result.failures).toMatchObject([{ stage: "repair", message: expect.stringMatching(/calligraphie/) }]);
  }, 90_000);

  it("sans critique (échec du modèle), la carte reste proposable mais non notée", async () => {
    const model = fakeModel({
      "art-director": [{ concepts: [concept("lettre", "type-first")] }],
      "design-planner": [plan("lettre", "type-first")],
    });
    const result = await designCards(brief(), SAMPLE, ports(model).ports);
    expect(result.status).toBe("completed");
    expect(result.quality).toBe("unreviewed");
    expect(result.failures).toMatchObject([{ conceptId: "lettre", stage: "critique" }]);
  }, 90_000);

  it("QR illisible : la carte est refusée et n'est pas critiquée", async () => {
    const model = fakeModel({
      "art-director": [{ concepts: [concept("lettre", "type-first")] }],
      "design-planner": [plan("lettre", "type-first")],
    });
    const result = await designCards(brief(), SAMPLE, ports(model, { noQr: true }).ports);
    expect(result.status).toBe("failed");
    expect(model.calls).not.toContain("art-critic");
    expect(result.failures).toMatchObject([{ stage: "technical", message: "QR illisible sur la carte" }]);
  }, 90_000);

  it("écarte une carte presque identique à une autre", async () => {
    const model = fakeModel({
      "art-director": [{ concepts: [concept("un", "type-first"), concept("deux", "type-first")] }],
      "design-planner": [plan("un", "type-first"), plan("deux", "type-first")],
      "art-critic": [critique(8), critique(9)],
    });
    const result = await designCards(brief(), SAMPLE, ports(model).ports);
    expect(result.candidates.map((c) => c.concept.id)).toEqual(["deux"]);
    expect(result.failures).toMatchObject([{ conceptId: "un", message: expect.stringMatching(/identique/) }]);
  }, 90_000);

  it("demande au Design Planner une réparation quand le compilateur refuse la spec", async () => {
    // Italiana n'a pas « œ » : le compilateur refuse la police du titre, le Design Planner en reçoit la raison.
    const italiana = { ...plan("plein-cadre"), fonts: { ...SPECS["full-bleed"].fonts, title: "Italiana" } };
    const model = fakeModel({
      "art-director": [{ concepts: [concept("plein-cadre", "full-bleed")] }],
      "design-planner": [italiana, plan("plein-cadre")],
      "prompt-architect": [PROMPT],
      "art-critic": [critique(8)],
    });
    const facts = { ...MARIAGE, title: "Les noces de cœur d'Aïcha & Koffi" };
    const result = await designCards(brief({ facts, mode: "express" }), SAMPLE, ports(model).ports);
    expect(result.failures).toEqual([]);
    expect(model.calls).toEqual(["art-director", "design-planner", "prompt-architect", "design-planner", "art-critic"]);
    expect(result.candidates[0]?.spec.fonts.title).toBe(SPECS["full-bleed"].fonts.title);
  }, 90_000);

  it("un concept qui échoue n'empêche pas les autres", async () => {
    const model = fakeModel({
      "art-director": [{ concepts: [concept("casse", "full-bleed"), concept("lettre", "type-first")] }],
      "design-planner": [{ nope: true }, plan("lettre", "type-first")],
      "art-critic": [critique(8)],
    });
    const result = await designCards(brief(), SAMPLE, ports(model).ports);
    expect(result.status).toBe("completed");
    expect(result.candidates.map((c) => c.concept.id)).toEqual(["lettre"]);
    expect(result.failures).toMatchObject([{ conceptId: "casse", stage: "planning" }]);
  }, 90_000);

  it("plafond d'images atteint : s'arrête et garde les cartes déjà faites", async () => {
    // Studio : 4 images. Deux concepts refont leur image (4 images) ; le troisième n'en a plus.
    const regenerate = { op: "regenerate-image" as const, target: null, value: "Plus calme." };
    const model = fakeModel({
      "art-director": [{ concepts: [concept("alpha", "full-bleed"), concept("beta", "editorial"), concept("gamma", "centered")] }],
      "design-planner": [plan("alpha"), plan("beta", "editorial"), plan("gamma", "centered")],
      "prompt-architect": [PROMPT, PROMPT, PROMPT, PROMPT, PROMPT],
      "art-critic": [critique(6, regenerate), critique(6.5), critique(6, regenerate), critique(6.4)],
    });
    const result = await designCards(brief(), SAMPLE, ports(model).ports);
    expect(result.usage.images).toBe(4);
    expect(result.candidates.map((c) => c.concept.id)).toEqual(["alpha", "beta"]);
    expect(result.failures).toMatchObject([{ conceptId: "gamma", stage: "budget" }]);
  }, 120_000);

  it("hommage avec portrait : refusé par la politique, la V1 prend le relais, aucun appel", async () => {
    const model = fakeModel({});
    const result = await designCards(brief({ facts: { ...MARIAGE, type: "funerailles" }, portrait: true }), SAMPLE, ports(model).ports);
    expect(result.status).toBe("unsupported");
    expect(model.calls).toEqual([]);
  });

  it("hommage sans portrait : chaque prompt d'image interdit toute personne", async () => {
    const model = fakeModel({
      "art-director": [{ concepts: [concept("aube", "full-bleed")] }],
      "design-planner": [plan("aube")],
      "prompt-architect": [{ prompt: "Lys blancs dans une lumière d'aube, tons doux et clairs, grande sobriété, profondeur légère." }],
      "art-critic": [critique(8)],
    });
    const { ports: p, prompts } = ports(model);
    await designCards(brief({ facts: { ...MARIAGE, type: "funerailles" }, mode: "express" }), SAMPLE, p);
    expect(prompts[0]).toContain("Aucun personnage, aucun visage, aucune silhouette.");
  }, 90_000);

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

  it("sans demande typographique, une carte sans image devient éditoriale (image par défaut)", async () => {
    const model = fakeModel({
      "art-director": [{ concepts: [concept("lettre", "type-first")] }],
      "design-planner": [plan("lettre", "editorial")],
      "prompt-architect": [PROMPT],
      "art-critic": [critique(7)],
    });
    const { ports: p, prompts } = ports(model);
    const result = await designCards(brief({ intent: "Pagne kente et or, chic.", mode: "express" }), SAMPLE, p);
    expect(result.status).toBe("completed");
    expect(result.candidates[0]!.concept.layout).toBe("editorial");
    expect(prompts).toHaveLength(1);
    // Le Design Planner n'a pas eu « type-first » comme famille à garder.
    expect(model.requests.find((r) => r.role === "art-director")!.system).not.toMatch(/- type-first :/);
  });
});
