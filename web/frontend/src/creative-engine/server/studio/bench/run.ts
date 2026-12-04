import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { cardImagePrompt } from "@/lib/card/imagePrompt";
import type { ImageAsset } from "../../../domain/document/types.ts";
import type { GuestSample } from "../../../host/guestFields.ts";
import { isSampleQrKey } from "../../../host/guestFields.ts";
import { composeOnImage } from "../../../host/proposals/aiCard.ts";
import { reviewCard } from "../agents/artCritic.ts";
import { renderPreview } from "../composition/preview.ts";
import { prepareServerCanvas } from "../composition/serverCanvas.ts";
import { toJpeg } from "../critique/raster.ts";
import { checkTechnical } from "../critique/technical.ts";
import type { StudioPorts, StudioResult } from "../pipeline.ts";
import { Budget, type CreativeBrief } from "../policy.ts";
import type { BenchBrief } from "./briefs.ts";
import { ratingPage, type Pair } from "./page.ts";

// Exécution du banc d'essai : pour chaque brief, une carte V1 (« Créer avec l'IA » : image puis composition
// fixe) et une carte V2 (studio, mode express), mêmes faits, même demande, même invité d'exemple. Chaque
// carte est contrôlée (format, QR) et notée par le même critique. Les résultats s'écrivent au fil de l'eau :
// un essai interrompu reprend où il s'est arrêté. Ensuite, la page de notation à l'aveugle est générée.

export type Variant = "v1" | "v2";

export interface BenchCard {
  readonly file: string | null;
  readonly seconds: number;
  readonly usage: { readonly llm: number; readonly images: number };
  /** Codes des contrôles techniques ratés ; null si la carte n'a pas été produite. */
  readonly technical: readonly string[] | null;
  readonly score: number | null;
  readonly quality: string | null;
  readonly error: string | null;
}

export interface BenchRow {
  readonly id: string;
  readonly type: string;
  readonly intent: string;
  readonly v1: BenchCard;
  readonly v2: BenchCard;
}

export interface BenchDeps {
  readonly ports: StudioPorts;
  readonly design: (brief: CreativeBrief, sample: GuestSample, ports: StudioPorts) => Promise<StudioResult>;
  readonly sample: GuestSample;
  readonly log: (line: string) => void;
}

/** Plafonds de la V1 dans le banc : une image, et un appel pour la critique. */
const V1_LIMITS = { maxLlmCalls: 1, maxImageCalls: 1 };
const elapsed = (start: number) => Math.round((Date.now() - start) / 100) / 10;
const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

const creativeBrief = (b: BenchBrief): CreativeBrief => ({ eventId: `bench-${b.id}`, facts: b.facts, intent: b.intent, mode: "express", portrait: false });

/** La V1 telle que l'éditeur la produit : prompt du type d'événement, image 4:5, composition `composeOnImage`. */
export async function runV1(brief: BenchBrief, deps: BenchDeps): Promise<{ card: BenchCard; jpeg: Buffer | null }> {
  const start = Date.now();
  const budget = new Budget(V1_LIMITS);
  try {
    const sizes = deps.ports.images.sizes;
    const size = sizes.find((s) => s === "4:5" || s === "1080x1350" || s === "1024x1280") ?? sizes[0];
    const image = await deps.ports.images.generate({ prompt: cardImagePrompt(brief.facts, brief.intent, 0), size }, budget);
    const { width, height } = await deps.ports.measure(image.bytes);
    const asset: ImageAsset = { kind: "image", mimeType: image.mimeType, width, height, source: { type: "local", key: `bench/${brief.id}` }, provenance: "ai" };
    const document = composeOnImage(asset, brief.facts, deps.sample);
    const seal = await (deps.ports.stubQr ?? deps.ports.seal)();
    const preview = await renderPreview(document, async (_id, a) => (isSampleQrKey(a.source.key) ? seal : a.source.key === asset.source.key ? image.bytes : null));
    // La V1 n'a pas de rapport de contraste : seuls le format et le QR sont contrôlés.
    const technical = await checkTechnical(preview, { treatment: "none", checks: [], passed: true, replacedCopy: [] } as never, deps.ports.sealQr);
    let score: number | null = null;
    let error: string | null = null;
    try {
      score = (await reviewCard(creativeBrief(brief), null, await toJpeg(preview, 720, 0.85), deps.ports.critic ?? deps.ports.model, budget)).score;
    } catch (e) {
      error = `critique : ${messageOf(e)}`;
    }
    const card = { file: `v1/${brief.id}.jpg`, seconds: elapsed(start), usage: budget.used, technical: technical.issues.map((i) => i.code), score, quality: null, error };
    return { card, jpeg: await toJpeg(preview, 1080, 0.88) };
  } catch (e) {
    return { card: { file: null, seconds: elapsed(start), usage: budget.used, technical: null, score: null, quality: null, error: messageOf(e) }, jpeg: null };
  }
}

/** La V2 : le studio en mode express, la meilleure carte. */
export async function runV2(brief: BenchBrief, deps: BenchDeps): Promise<{ card: BenchCard; jpeg: Buffer | null }> {
  const start = Date.now();
  try {
    const result = await deps.design(creativeBrief(brief), deps.sample, deps.ports);
    const best = result.candidates[0];
    const error = best ? null : (result.reason ?? (result.failures.map((f) => `${f.stage} : ${f.message}`).join(" ; ") || "aucune carte"));
    const card = {
      file: best ? `v2/${brief.id}.jpg` : null,
      seconds: elapsed(start),
      usage: result.usage,
      technical: best ? best.technical.issues.map((i) => i.code) : null,
      score: best?.review?.score ?? null,
      quality: result.quality,
      error,
    };
    return { card, jpeg: best ? await toJpeg(best.preview, 1080, 0.88) : null };
  } catch (e) {
    return { card: { file: null, seconds: elapsed(start), usage: { llm: 0, images: 0 }, technical: null, score: null, quality: null, error: messageOf(e) }, jpeg: null };
  }
}

const done = (row: BenchRow | undefined) => row !== undefined && row.v1.file !== null && row.v2.file !== null;

/**
 * Lance le banc dans `outDir` (results.json, v1/, v2/, noter.html, cle.json). Les briefs déjà réussis sont
 * sautés ; `concurrency` briefs à la fois.
 */
export async function runBench(briefs: readonly BenchBrief[], deps: BenchDeps, outDir: string, concurrency = 3): Promise<BenchRow[]> {
  prepareServerCanvas();
  for (const dir of ["v1", "v2"]) mkdirSync(join(outDir, dir), { recursive: true });
  const resultsPath = join(outDir, "results.json");
  const previous = new Map<string, BenchRow>(
    existsSync(resultsPath) ? (JSON.parse(readFileSync(resultsPath, "utf8")) as BenchRow[]).map((r) => [r.id, r]) : [],
  );
  const rows = new Map(previous);
  const save = () => writeFileSync(resultsPath, JSON.stringify(briefs.flatMap((b) => rows.get(b.id) ?? []), null, 2));

  const queue = briefs.filter((b) => !done(previous.get(b.id)));
  async function worker() {
    for (let brief = queue.shift(); brief; brief = queue.shift()) {
      // Reprise : une carte déjà réussie est gardée, seule celle qui manque est refaite (pas de crédits en double).
      const before = previous.get(brief.id);
      const keep = (card: BenchCard | undefined) => (card?.file ? { card, jpeg: null } : null);
      const [v1, v2] = await Promise.all([keep(before?.v1) ?? runV1(brief, deps), keep(before?.v2) ?? runV2(brief, deps)]);
      for (const [variant, out] of [["v1", v1], ["v2", v2]] as const) if (out.jpeg) writeFileSync(join(outDir, variant, `${brief.id}.jpg`), out.jpeg);
      rows.set(brief.id, { id: brief.id, type: brief.facts.type, intent: brief.intent, v1: v1.card, v2: v2.card });
      save();
      deps.log(`${brief.id} · V1 ${v1.card.file ? `${v1.card.score ?? "?"}` : "échec"} · V2 ${v2.card.file ? `${v2.card.score ?? "?"}` : "échec"}`);
    }
  }
  await Promise.all(Array.from({ length: Math.max(1, concurrency) }, worker));
  save();
  const all = briefs.flatMap((b) => rows.get(b.id) ?? []);
  writeRatingPage(all, outDir);
  return all;
}

/**
 * Côtés tirés au hasard (graine fixe : la page reste la même si on la régénère), clé gardée à part. Les images
 * de la page sont des copies aux noms neutres (aveugle/3-a.jpg) : rien ne trahit la version.
 */
export function blindPairs(rows: readonly BenchRow[], seed = 2027): { pairs: Pair[]; key: Record<string, { a: Variant; b: Variant }>; copies: [string, string][] } {
  let state = seed;
  const random = () => ((state = (state * 1103515245 + 12345) % 2147483648) / 2147483648);
  const pairs: Pair[] = [];
  const key: Record<string, { a: Variant; b: Variant }> = {};
  const copies: [string, string][] = [];
  for (const row of rows) {
    if (!row.v1.file || !row.v2.file) continue;
    const v2First = random() < 0.5;
    const side = v2First ? { a: "v2" as const, b: "v1" as const } : { a: "v1" as const, b: "v2" as const };
    key[row.id] = side;
    const n = pairs.length + 1;
    const a = `aveugle/${n}-a.jpg`;
    const b = `aveugle/${n}-b.jpg`;
    copies.push([row[side.a].file!, a], [row[side.b].file!, b]);
    pairs.push({ id: row.id, type: row.type, intent: row.intent, a, b });
  }
  return { pairs, key, copies };
}

export function writeRatingPage(rows: readonly BenchRow[], outDir: string): void {
  const { pairs, key, copies } = blindPairs(rows);
  mkdirSync(join(outDir, "aveugle"), { recursive: true });
  for (const [from, to] of copies) copyFileSync(join(outDir, from), join(outDir, to));
  writeFileSync(join(outDir, "noter.html"), ratingPage(pairs));
  writeFileSync(join(outDir, "cle.json"), JSON.stringify(key, null, 2));
}
