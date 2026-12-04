import QRCode from "qrcode";
import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { SPECS } from "../__fixtures__/specs.ts";
import { weightedScore } from "../agents/artCritic.ts";
import { critiqueSchema, type Critique, type DesignSpec, type RepairOp } from "../contracts.ts";
import { bestVersion, rank } from "./rank.ts";
import { applyRepair, MAX_OPS, selectRepair } from "./repair.ts";

vi.mock("server-only", () => ({}));
const { readQr, toJpeg } = await import("./raster.ts");

const issue = (repair: RepairOp | null, severity: "minor" | "major" | "critical" = "major", observable = true) => ({
  category: "typography" as const,
  severity,
  observable,
  explanation: "Défaut de test.",
  repair,
});
const critique = (issues: Critique["issues"]): Critique => ({
  scores: { direction: 7, composition: 7, typography: 7, originality: 7, palette: 7, premium: 7, brief: 7 },
  issues,
  confidence: 0.7,
  summary: "",
});
const op = (o: RepairOp["op"], target: RepairOp["target"], value: string | null): RepairOp => ({ op: o, target, value });
const FULL = SPECS["full-bleed"];

describe("score du critique", () => {
  it("pondère les critères comme la spécification (60 % direction, composition, typographie)", () => {
    expect(weightedScore({ direction: 10, composition: 10, typography: 10, originality: 0, palette: 0, premium: 0, brief: 0 })).toBe(6);
    expect(weightedScore({ direction: 8, composition: 8, typography: 8, originality: 8, palette: 8, premium: 8, brief: 8 })).toBe(8);
  });

  it("le schéma de critique devient un JSON Schema fermé", () => {
    const json = z.toJSONSchema(critiqueSchema, { target: "draft-7" }) as { additionalProperties?: boolean };
    expect(json.additionalProperties).toBe(false);
  });
});

describe("choix des corrections", () => {
  it("ignore les défauts mineurs, de goût, ou sans correction ; critiques d'abord", () => {
    const ops = selectRepair(
      critique([
        issue(op("set-density", null, "dense"), "minor"),
        issue(op("set-treatment", null, "panel"), "major", false),
        issue(null, "critical"),
        issue(op("set-title-scale", null, "0.9"), "major"),
        issue(op("set-font", "title", "Cinzel"), "critical"),
      ]),
    );
    expect(ops.map((o) => o.op)).toEqual(["set-font", "set-title-scale"]);
  });

  it(`une cible une seule fois, ${MAX_OPS} opérations au plus`, () => {
    const ops = selectRepair(
      critique([
        issue(op("set-font", "title", "Cinzel")),
        issue(op("set-font", "title", "Marcellus")),
        issue(op("set-color", "ink", "#FFFFFF")),
        issue(op("set-color", "muted", "#CCCCCC")),
        issue(op("set-density", null, "dense")),
      ]),
    );
    expect(ops).toEqual([op("set-font", "title", "Cinzel"), op("set-color", "ink", "#FFFFFF"), op("set-color", "muted", "#CCCCCC")]);
  });
});

describe("application des corrections", () => {
  it("applique un patch valide, sans toucher à l'image pour un défaut typographique", () => {
    const r = applyRepair(FULL, [op("set-font", "title", "Cinzel"), op("set-density", null, "dense")], true);
    expect(r.spec.fonts.title).toBe("Cinzel");
    expect(r.spec.params.density).toBe("dense");
    expect(r.regenerate).toBeNull();
  });

  it("écarte ce qui rendrait la spec invalide, et garde le reste", () => {
    const r = applyRepair(
      FULL,
      [
        op("set-font", "accent", "Pinyon Script"), // calligraphie pour les petites formules
        op("set-font", "title", "Comic Sans"), // hors catalogue
        op("set-color", "ink", FULL.palette.background), // contraste nul
        op("set-title-scale", null, "3"), // hors bornes
        op("clear-copy", "guest", null), // le nom de l'invité ne disparaît pas
        op("set-treatment", null, "panel"),
      ],
      true,
    );
    expect(r.applied).toEqual([op("set-treatment", null, "panel")]);
    expect(r.rejected).toHaveLength(5);
    expect(r.spec).toEqual({ ...FULL, treatment: "panel" });
  });

  it("passer en typographique retire l'image ; l'inverse est refusé", () => {
    expect(applyRepair(FULL, [op("set-layout", null, "type-first")], true).spec.assets).toEqual([]);
    const typeFirst = SPECS["type-first"];
    expect(applyRepair(typeFirst, [op("set-layout", null, "full-bleed")], false).applied).toEqual([]);
  });

  it("refait l'image si la zone des textes bouge sur l'image, pas pour un espacement ou un recadrage", () => {
    expect(applyRepair(FULL, [op("set-layout", null, "asymmetric")], true).regenerate).toMatch(/changé de place/);
    expect(applyRepair(FULL, [op("set-density", null, "dense")], true).regenerate).toBeNull();
    // split : aucun texte sur l'image ; changer de côté la recadre seulement.
    const split: DesignSpec = SPECS.split;
    expect(applyRepair(split, [op("set-image-side", null, split.params.imageSide === "left" ? "right" : "left")], true).regenerate).toBeNull();
    expect(applyRepair(FULL, [op("set-layout", null, "editorial")], true).regenerate).toBeNull();
  });

  it("nouvelle image demandée par le critique, refusée sur une carte sans image", () => {
    expect(applyRepair(FULL, [op("regenerate-image", null, "Sujet trop à gauche")], true).regenerate).toBe("Sujet trop à gauche");
    expect(applyRepair(SPECS["type-first"], [op("regenerate-image", null, "x")], false).rejected).toHaveLength(1);
  });
});

describe("classement", () => {
  const passed = { passed: true, issues: [] };
  const failed = { passed: false, issues: [{ code: "qr" as const, message: "QR" }] };
  const review = (score: number) => ({ critique: critique([]), score });

  it("meilleure version : contrôles techniques d'abord, puis score", () => {
    const versions = [
      { spec: FULL, technical: passed, review: review(7), id: 0 },
      { spec: FULL, technical: failed, review: review(9.5), id: 1 },
      { spec: FULL, technical: passed, review: review(7.8), id: 2 },
    ];
    expect(bestVersion(versions)?.id).toBe(2);
    expect(bestVersion([versions[1]!])).toBeNull();
  });

  it("classe par score, écarte les doublons, signale la qualité", () => {
    const { ranked, duplicates, quality } = rank([
      { spec: FULL, technical: passed, review: review(7.5), id: "a" },
      { spec: SPECS.editorial, technical: passed, review: null, id: "b" },
      { spec: { ...FULL, conceptId: "autre" }, technical: passed, review: review(7.9), id: "c" },
    ]);
    expect(ranked.map((r) => r.id)).toEqual(["c", "b"]);
    expect(duplicates.map((r) => r.id)).toEqual(["a"]);
    expect(quality).toBe("below-threshold");
  });
});

describe("raster sans sharp (production)", () => {
  it("lit le QR, aussi après réduction en JPEG", async () => {
    const qr = await QRCode.toBuffer("https://here.example/i/x", { margin: 4, width: 300 });
    const png = await sharp({ create: { width: 1080, height: 1350, channels: 3, background: "#F4EFE6" } }).composite([{ input: qr, left: 740, top: 1000 }]).png().toBuffer();
    expect(await readQr(png)).toBe("https://here.example/i/x");
    const jpeg = await toJpeg(png, 720, 0.6);
    expect((await sharp(jpeg).metadata()).width).toBe(720);
    expect(await readQr(jpeg)).toBe("https://here.example/i/x");
  });

  it("lit le QR dans une zone de l'image, quelle que soit sa taille", async () => {
    const qr = await QRCode.toBuffer("https://here.example/i/x", { margin: 4, width: 300 });
    const png = await sharp({ create: { width: 1080, height: 1350, channels: 3, background: "#F4EFE6" } }).composite([{ input: qr, left: 740, top: 1000 }]).png().toBuffer();
    const seal = { x: 700 / 1080, y: 960 / 1350, width: 380 / 1080, height: 390 / 1350 };
    expect(await readQr(await toJpeg(png, 720, 0.6), seal)).toBe("https://here.example/i/x");
    expect(await readQr(png, { x: 0, y: 0, width: 0.5, height: 0.5 })).toBeNull();
  });
});
