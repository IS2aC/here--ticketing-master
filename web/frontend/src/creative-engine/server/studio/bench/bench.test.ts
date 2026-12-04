import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import QRCode from "qrcode";
import sharp from "sharp";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { SAMPLE } from "../__fixtures__/specs.ts";
import type { StructuredModel, StructuredRequest } from "../agents/structuredModel.ts";
import type { Candidate, StudioPorts, StudioResult } from "../pipeline.ts";
import { Budget, resolvePolicy, type CreativeBrief } from "../policy.ts";
import { parseManifest } from "../references/schema.ts";
import { REFERENCES } from "../references/manifest.ts";
import { referencesText, selectReferences } from "../references/select.ts";
import { BENCH_BRIEFS } from "./briefs.ts";
import { agreement, bestThreshold, calibrate, percentile, reportMarkdown, spearman, type Key, type Notes } from "./calibrate.ts";
import { ratingPage } from "./page.ts";

vi.mock("server-only", () => ({}));
const { runBench, blindPairs } = await import("./run.ts");
const { direct } = await import("../agents/artDirector.ts");

// Phase 6 : références curatées, banc d'essai V1 / V2 et calibration, avec des fournisseurs simulés.

const QR_URL = "https://here.example/i/apercu";
const DOCS = join(import.meta.dirname, "../../../../../../../docs/here-creative-engine-v2");
let seal: Buffer;

beforeAll(async () => {
  const qr = await QRCode.toBuffer(QR_URL, { margin: 4, width: 230 });
  seal = await sharp({ create: { width: 260, height: 318, channels: 4, background: "#FFFFFF" } }).composite([{ input: qr, top: 15, left: 15 }]).png().toBuffer();
});

const sameScores = (score: number) => ({
  scores: { direction: score, composition: score, typography: score, originality: score, palette: score, premium: score, brief: score },
  issues: [],
  confidence: 0.8,
  summary: "Critique de test.",
});

function critic(score: number): StructuredModel & { requests: StructuredRequest<unknown>[] } {
  const requests: StructuredRequest<unknown>[] = [];
  return {
    requests,
    async complete<T>(request: StructuredRequest<T>, budget: Budget): Promise<T> {
      budget.reserve("llm");
      requests.push(request as StructuredRequest<unknown>);
      return request.schema.parse(request.role === "art-director" ? { concepts: [] } : sameScores(score));
    },
  };
}

function ports(model: StructuredModel): StudioPorts {
  return {
    model,
    images: {
      sizes: ["4:5", "1:1"],
      async generate(_request, budget) {
        budget.reserve("image");
        return { bytes: await sharp({ create: { width: 864, height: 1080, channels: 3, background: "#C9A24A" } }).jpeg().toBuffer(), mimeType: "image/jpeg" };
      },
    },
    seal: async () => seal,
    sealQr: QR_URL,
    measure: async (bytes) => {
      const { width, height } = await sharp(bytes).metadata();
      return { width: width!, height: height! };
    },
  };
}

describe("références curatées", () => {
  it("le manifeste est valide et chaque image existe dans la doc", () => {
    expect(REFERENCES.length).toBeGreaterThanOrEqual(2);
    for (const r of REFERENCES) {
      expect(existsSync(join(DOCS, r.assetKey)), r.assetKey).toBe(true);
      expect(r.providerInput).toBe(false);
    }
  });

  it("refuse une image à licence inconnue envoyée au fournisseur, et les doublons", () => {
    const base = { ...REFERENCES[0]! };
    expect(() => parseManifest([{ ...base, providerInput: true }])).toThrow();
    expect(() => parseManifest([base, base])).toThrow(/double/);
    expect(() => parseManifest([{ ...base, events: ["gala"] }])).toThrow();
  });

  it("sélection par type d'événement, 3 au plus, diversité de mise en page", () => {
    expect(selectReferences("mariage").map((r) => r.id)).toEqual(["talon-mariage-bordeaux"]);
    expect(selectReferences("reunion")).toEqual([]);
    const pool = ["a", "b", "c", "d"].map((id, i) => ({ ...REFERENCES[0]!, id: `ref-${id}`, layout: i < 2 ? ("split" as const) : ("editorial" as const), humanScore: 5 - i }));
    expect(selectReferences("mariage", pool).map((r) => r.id)).toEqual(["ref-a", "ref-c", "ref-b"]);
    expect(referencesText(selectReferences("mariage"))).toMatch(/talon détachable/);
  });

  it("l'Art Director reçoit les principes, jamais la source ni l'image", async () => {
    const model = critic(7);
    const brief: CreativeBrief = { eventId: "e", facts: BENCH_BRIEFS[0]!.facts, intent: "", mode: "express", portrait: false };
    const policy = resolvePolicy(brief);
    await direct(brief, policy, model, new Budget(policy)).catch(() => []); // réponse factice refusée : seul le prompt compte
    const system = model.requests[0]!.system;
    expect(system).toMatch(/talon-mariage-bordeaux/);
    expect(system).toMatch(/jamais une composition à copier/);
    expect(system).not.toMatch(/Pinterest|qr-talon-mariage\.jpg/);
  });
});

describe("briefs du banc", () => {
  it("24 briefs, identifiants uniques, tous les types visés, aucune demande vide", () => {
    expect(BENCH_BRIEFS).toHaveLength(24);
    expect(new Set(BENCH_BRIEFS.map((b) => b.id)).size).toBe(24);
    const types = new Set(BENCH_BRIEFS.map((b) => b.facts.type));
    for (const t of ["mariage", "dot", "anniversaire", "seminaire", "concert_prive", "festival", "funerailles"]) expect(types).toContain(t);
    for (const b of BENCH_BRIEFS) expect(b.intent.trim().length).toBeGreaterThan(5);
  });
});

describe("exécution du banc (fournisseurs simulés)", () => {
  it("V1 et V2 par brief, fichiers, reprise, page à l'aveugle sans indice de version", async () => {
    const out = mkdtempSync(join(tmpdir(), "bench-"));
    const v2Preview = await sharp({ create: { width: 1080, height: 1350, channels: 3, background: "#222222" } }).png().toBuffer();
    const design = vi.fn(async (): Promise<StudioResult> => ({
      status: "completed",
      candidates: [{ preview: v2Preview, technical: { passed: true, issues: [] }, review: { score: 7.4, critique: sameScores(7.4) } } as unknown as Candidate],
      quality: "below-threshold",
      failures: [],
      usage: { llm: 4, images: 1 },
      reason: null,
    }));
    const model = critic(6.2);
    const deps = { ports: ports(model), design, sample: SAMPLE, log: () => {} };
    const briefs = BENCH_BRIEFS.slice(0, 2);
    const rows = await runBench(briefs, deps, out, 2);

    expect(rows.map((r) => r.id)).toEqual(briefs.map((b) => b.id));
    const row = rows[0]!;
    expect(row.v1).toMatchObject({ file: `v1/${row.id}.jpg`, score: 6.2, technical: [], usage: { llm: 1, images: 1 }, error: null });
    expect(row.v2).toMatchObject({ file: `v2/${row.id}.jpg`, score: 7.4, quality: "below-threshold", usage: { llm: 4, images: 1 } });
    // Le critique de la V1 ne reçoit ni concept ni spec, ni le titre de l'événement.
    const sent = JSON.parse(model.requests.find((r) => r.role === "art-critic")!.user);
    expect(sent.concept).toBeUndefined();
    expect(JSON.stringify(sent)).not.toContain(briefs[0]!.facts.title);

    const html = readFileSync(join(out, "noter.html"), "utf8");
    expect(html).toContain("aveugle/1-a.jpg");
    expect(html).not.toMatch(/v1\/|v2\//);
    expect(existsSync(join(out, "aveugle/2-b.jpg"))).toBe(true);
    const key = JSON.parse(readFileSync(join(out, "cle.json"), "utf8"));
    expect(Object.keys(key)).toEqual(briefs.map((b) => b.id));

    // Reprise : rien n'est refait.
    design.mockClear();
    await runBench(briefs, deps, out, 2);
    expect(design).not.toHaveBeenCalled();

    // Une V1 ratée est refaite seule ; la V2 réussie est gardée.
    const saved = JSON.parse(readFileSync(join(out, "results.json"), "utf8"));
    saved[1].v1 = { ...saved[1].v1, file: null, score: null, error: "Génération d'image : busy" };
    writeFileSync(join(out, "results.json"), JSON.stringify(saved));
    const rerun = await runBench(briefs, deps, out, 2);
    expect(design).not.toHaveBeenCalled();
    expect(rerun[1]!.v1).toMatchObject({ file: `v1/${briefs[1]!.id}.jpg`, error: null });
  }, 30_000);

  it("côtés tirés au hasard mais reproductibles", () => {
    const card = (file: string) => ({ file, seconds: 1, usage: { llm: 0, images: 0 }, technical: [], score: 7, quality: null, error: null });
    const rows = BENCH_BRIEFS.slice(0, 10).map((b) => ({ id: b.id, type: b.facts.type, intent: b.intent, v1: card(`v1/${b.id}.jpg`), v2: card(`v2/${b.id}.jpg`) }));
    const first = blindPairs(rows);
    expect(blindPairs(rows).key).toEqual(first.key);
    const sides = Object.values(first.key).map((k) => k.a);
    expect(sides).toContain("v1");
    expect(sides).toContain("v2");
  });

  it("la page échappe la demande de l'organisateur", () => {
    const html = ratingPage([{ id: "x-1", type: "mariage", intent: `<script>alert("x")</script>`, a: "aveugle/1-a.jpg", b: "aveugle/1-b.jpg" }]);
    expect(html).not.toContain(`<script>alert`);
    expect(html).toContain("&lt;script&gt;");
  });
});

describe("dépouillement", () => {
  const card = (score: number | null, extra = {}) => ({ file: "f.jpg", seconds: 10, usage: { llm: 4, images: 1 }, technical: [], score, quality: null, error: null, ...extra });
  const rows = [
    { id: "a1", type: "mariage", intent: "x", v1: card(6), v2: card(8.4) },
    { id: "a2", type: "dot", intent: "x", v1: card(5.5), v2: card(7.9, { seconds: 30 }) },
    { id: "a3", type: "dot", intent: "x", v1: card(6.8, { technical: ["qr"] }), v2: card(null, { file: null }) },
  ];
  const key: Key = { a1: { a: "v2", b: "v1" }, a2: { a: "v1", b: "v2" }, a3: { a: "v1", b: "v2" } };
  const n = (s: 1 | 2 | 3 | 4 | 5, envoyable: "oui" | "non") => ({ prestige: s, lisibilite: s, originalite: s, envoyable });
  const notes: Notes = {
    a1: { preference: "a", a: n(5, "oui"), b: n(2, "non") },
    a2: { preference: "b", a: n(2, "non"), b: n(4, "oui") },
    a3: { preference: "egal", a: n(3, "non") },
  };

  it("préférence V2, rejet technique, coût par carte acceptée, seuil", () => {
    const report = calibrate(rows, key, notes);
    expect(report).toMatchObject({ compared: 3, v2Wins: 2, v1Wins: 0, ties: 1, preferenceV2: 1 });
    expect(report.stats.v1).toMatchObject({ produced: 3, technicalFailures: 1, rejectionRate: 0.33 });
    expect(report.stats.v2).toMatchObject({ produced: 2, rejectionRate: 0.33, perAccepted: { llm: 6, images: 1.5 }, p50: 10, p95: 30, sendableRate: 1 });
    expect(report.threshold).toMatchObject({ value: 6.9, balancedAccuracy: 1 });
    expect(reportMarkdown(report, 8)).toMatch(/Préférence V2 sur les comparaisons tranchées : \*\*100 %\*\*/);
  });

  it("outils statistiques", () => {
    expect(percentile([5, 1, 3, 2, 4], 50)).toBe(3);
    expect(percentile([], 95)).toBeNull();
    expect(spearman([1, 2, 3, 4], [10, 20, 30, 40])).toBe(1);
    expect(spearman([1, 2, 3], [3, 2, 1])).toBe(-1);
    expect(bestThreshold([{ score: 9, sendable: true }])).toBeNull();
  });

  it("accord d'un critique réévalué, par pondération et par critère", () => {
    const flat = (v: number) => ({ direction: v, composition: v, typography: v, originality: v, palette: v, premium: v, brief: v });
    const rescored = [
      { id: "a1", variant: "v2" as const, scores: { ...flat(8), premium: 9 }, error: null },
      { id: "a1", variant: "v1" as const, scores: { ...flat(3), premium: 2 }, error: null },
      { id: "a2", variant: "v1" as const, scores: { ...flat(4), premium: 3 }, error: null },
      { id: "a2", variant: "v2" as const, scores: { ...flat(6), premium: 7 }, error: null },
      { id: "a3", variant: "v2" as const, scores: null, error: "x" },
    ];
    const result = agreement(rescored, key, notes, { egal: flat(1 / 7) });
    expect(result.cards).toBe(4);
    expect(result.byWeights.egal!.correlation).toBeGreaterThan(0.9);
    expect(result.byCriterion.premium).toBeGreaterThan(0.9);
  });
});
