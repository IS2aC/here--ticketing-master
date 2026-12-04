import "server-only";
import type { CreativeDocument, ImageAsset } from "../../domain/document/types.ts";
import type { GuestSample } from "../../host/guestFields.ts";
import { isSampleQrKey } from "../../host/guestFields.ts";
import { direct } from "./agents/artDirector.ts";
import { review, type Review } from "./agents/artCritic.ts";
import { planDesign } from "./agents/designPlanner.ts";
import { writeAssetPrompt } from "./agents/promptArchitect.ts";
import { AgentError, type StructuredModel } from "./agents/structuredModel.ts";
import { imageSize } from "./composition/assetPlacement.ts";
import { CompileError, compileWithContrast, type CompileReport } from "./composition/compileDesign.ts";
import { planLayout } from "./composition/layouts.ts";
import { renderPreview } from "./composition/preview.ts";
import { prepareServerCanvas } from "./composition/serverCanvas.ts";
import { bestVersion, rank } from "./critique/rank.ts";
import { toJpeg } from "./critique/raster.ts";
import { applyRepair, selectRepair } from "./critique/repair.ts";
import { checkTechnical, type TechnicalReport } from "./critique/technical.ts";
import { QUALITY_THRESHOLD, type Concept, type DesignSpec, type RepairOp } from "./contracts.ts";
import { Budget, BudgetExceeded, resolvePolicy, type CreativeBrief, type StudioPolicy } from "./policy.ts";

// Chaîne du studio V2 (spécification § 6) : concepts → spec → image → carte compilée, rendue, contrôlée,
// critiquée, et corrigée dans la limite du mode. Pas encore de job durable (phase 5) : un appel, un résultat.
// Un concept qui échoue n'arrête pas les autres ; une annulation arrête tout ; un budget épuisé garde ce qui
// est fait.

export interface GeneratedImage {
  readonly bytes: Uint8Array;
  readonly mimeType: "image/png" | "image/jpeg" | "image/webp";
}

/** Port du fournisseur d'images. L'image est toujours demandée sans texte ; aucune photo n'est jointe. */
export interface ImageGenerator {
  readonly sizes: readonly string[];
  generate(request: { readonly prompt: string; readonly size: string | undefined }, budget: Budget, signal?: AbortSignal): Promise<GeneratedImage>;
}

export interface StudioPorts {
  readonly model: StructuredModel;
  /** Modèle de vision de l'Art Critic (par défaut, le même que les autres agents). */
  readonly critic?: StructuredModel;
  readonly images: ImageGenerator;
  /** Octets du sceau d'aperçu, et ce que son QR fictif contient (pour le contrôle technique). */
  readonly seal: () => Promise<Uint8Array>;
  /** QR d'aperçu du talon de billet des cartes V2 (par défaut, le sceau, posé dans la tuile du talon). */
  readonly stubQr?: () => Promise<Uint8Array>;
  readonly sealQr: string;
  /** Dimensions d'une image générée (le fournisseur ne les donne pas toujours). */
  readonly measure: (bytes: Uint8Array) => Promise<{ width: number; height: number }>;
}

export interface Candidate {
  readonly concept: Concept;
  readonly spec: DesignSpec;
  readonly document: CreativeDocument;
  readonly report: CompileReport;
  readonly technical: TechnicalReport;
  /** Critique de cette version ; null si le critique a échoué ou n'était pas permis. */
  readonly review: Review | null;
  /** Aperçu PNG 1080 × 1350, invité d'exemple compris. */
  readonly preview: Buffer;
  /** Fichiers des images du document, par clé de ressource (à stocker avec le document choisi). */
  readonly files: ReadonlyMap<string, GeneratedImage>;
  /** Prompt envoyé au fournisseur d'images, pour le journal du job. */
  readonly imagePrompt: string | null;
  /** Version retenue (0 : première) sur `versions` produites pour ce concept. */
  readonly version: number;
  readonly versions: number;
  /** Corrections appliquées pour arriver à cette version. */
  readonly repairs: readonly RepairOp[];
}

export interface Failure {
  readonly conceptId: string | null;
  readonly stage: "direction" | "planning" | "prompt" | "image" | "composition" | "technical" | "critique" | "repair" | "budget";
  readonly message: string;
}

export interface StudioResult {
  readonly status: "completed" | "failed" | "unsupported";
  /** Cartes valides, de la meilleure à la moins bonne, sans doublon. */
  readonly candidates: readonly Candidate[];
  /** « below-threshold » : aucune carte n'atteint le seuil du critique ; « unreviewed » : aucune n'a été notée. */
  readonly quality: "ok" | "below-threshold" | "unreviewed" | null;
  readonly failures: readonly Failure[];
  readonly usage: { readonly llm: number; readonly images: number };
  /** Brief refusé par la politique : la raison, et la V1 prend le relais. */
  readonly reason: string | null;
}

/** Étape en cours, pour la progression du job (mêmes valeurs que card_studio_jobs.stage). */
export type StudioStage = "directing" | "planning" | "generating" | "composing" | "reviewing";
export type OnProgress = (stage: StudioStage, usage: { readonly llm: number; readonly images: number }) => void;

const isAbort = (error: unknown, signal?: AbortSignal) =>
  signal?.aborted === true || (error instanceof AgentError && error.code === "aborted");

interface Context {
  readonly brief: CreativeBrief;
  readonly sample: GuestSample;
  readonly ports: StudioPorts;
  readonly policy: StudioPolicy;
  readonly budget: Budget;
  readonly seal: Uint8Array;
  readonly failures: Failure[];
  readonly signal?: AbortSignal;
  readonly progress: (stage: StudioStage) => void;
}

export async function designCards(
  brief: CreativeBrief,
  sample: GuestSample,
  ports: StudioPorts,
  signal?: AbortSignal,
  onProgress?: OnProgress,
): Promise<StudioResult> {
  const policy = resolvePolicy(brief);
  const budget = new Budget(policy);
  if (!policy.supported) return { status: "unsupported", candidates: [], quality: null, failures: [], usage: budget.used, reason: policy.reason };
  prepareServerCanvas();
  const progress = (stage: StudioStage) => onProgress?.(stage, budget.used);

  const failures: Failure[] = [];
  let concepts: Concept[];
  progress("directing");
  try {
    concepts = await direct(brief, policy, ports.model, budget, signal);
  } catch (error) {
    if (isAbort(error, signal)) throw error;
    return { status: "failed", candidates: [], quality: null, failures: [{ conceptId: null, stage: "direction", message: messageOf(error) }], usage: budget.used, reason: null };
  }

  const context: Context = { brief, sample, ports, policy, budget, seal: await (ports.stubQr ?? ports.seal)(), failures, signal, progress };
  const kept: Candidate[] = [];
  for (const concept of concepts) {
    signal?.throwIfAborted();
    const { best, stop } = await designConcept(context, concept);
    if (best) kept.push(best);
    if (stop) break;
  }
  const { ranked, duplicates, quality } = rank(kept);
  for (const d of duplicates) failures.push({ conceptId: d.concept.id, stage: "technical", message: "Carte presque identique à une autre, écartée" });
  return { status: ranked.length > 0 ? "completed" : "failed", candidates: ranked, quality: ranked.length > 0 ? quality : null, failures, usage: budget.used, reason: null };
}

/** Un concept : versions successives (première, puis corrections), et la meilleure qui passe les contrôles. */
async function designConcept(context: Context, concept: Concept): Promise<{ best: Candidate | null; stop: boolean }> {
  const { brief, ports, policy, budget, signal, failures, progress } = context;
  const versions: Candidate[] = [];
  let stage: Failure["stage"] = "planning";
  let stop = false;
  try {
    progress("planning");
    let spec = await planDesign(brief, concept, ports.model, budget, { hasImage: concept.layout !== "type-first", signal });
    let image: { asset: ImageAsset; files: Map<string, GeneratedImage>; prompt: string } | null = null;
    let correction: string | null = null;
    let repairs: RepairOp[] = [];

    for (let attempt = 0; attempt <= policy.maxRepairs; attempt++) {
      signal?.throwIfAborted();
      const plan = planLayout(spec, spec.assets.length > 0);
      if (spec.assets.length === 0) image = null;
      else if (!image || correction !== null) {
        stage = "prompt";
        progress("generating");
        const prompt = await writeAssetPrompt(brief, concept, spec, plan, policy, ports.model, budget, signal, correction);
        stage = "image";
        const generated = await ports.images.generate({ prompt, size: imageSize(plan, ports.images.sizes) }, budget, signal);
        const { width, height } = await ports.measure(generated.bytes);
        const key = `studio/${concept.id}/${spec.assets[0]!.id}-${attempt}`;
        image = {
          asset: { kind: "image", mimeType: generated.mimeType, width, height, source: { type: "local", key }, provenance: "ai" },
          files: new Map([[key, generated]]),
          prompt,
        };
      }

      stage = "composition";
      progress("composing");
      const files = image?.files ?? new Map<string, GeneratedImage>();
      const bytesOf = async (_id: string, asset: ImageAsset) =>
        isSampleQrKey(asset.source.key) ? context.seal : (files.get(asset.source.key)?.bytes ?? null);
      const input = { facts: brief.facts, sample: context.sample, background: image?.asset ?? null };
      let compiled;
      try {
        compiled = await compileWithContrast(spec, input, bytesOf);
      } catch (error) {
        // Le Design Planner a droit à une réparation sur la première version (textes trop longs, glyphe absent) ;
        // une correction du critique qui ne compile pas est simplement abandonnée.
        if (!(error instanceof CompileError) || attempt > 0) throw error;
        stage = "planning";
        spec = await planDesign(brief, concept, ports.model, budget, { hasImage: image !== null, previous: spec, problems: [error.message], signal });
        if (spec.assets.length > 0 && !image) throw new CompileError("La réparation demande une image que ce concept n'a pas");
        stage = "composition";
        compiled = await compileWithContrast(spec, { ...input, background: spec.assets.length > 0 ? input.background : null }, bytesOf);
      }
      const preview = await renderPreview(compiled.document, bytesOf);
      stage = "technical";
      const technical = await checkTechnical(preview, compiled.report, ports.sealQr);

      let critique: Review | null = null;
      if (policy.critique && technical.passed) {
        stage = "critique";
        progress("reviewing");
        try {
          critique = await review(brief, concept, spec, await toJpeg(preview, 720, 0.85), ports.critic ?? ports.model, budget, signal);
        } catch (error) {
          if (isAbort(error, signal) || error instanceof BudgetExceeded) throw error;
          // Sans critique, la carte reste proposable : elle passe après les cartes notées.
          failures.push({ conceptId: concept.id, stage: "critique", message: messageOf(error) });
        }
      }
      versions.push({
        concept,
        spec,
        document: compiled.document,
        report: compiled.report,
        technical,
        review: critique,
        preview,
        files,
        imagePrompt: image?.prompt ?? null,
        version: attempt,
        versions: 0,
        repairs,
      });
      if (!technical.passed) failures.push({ conceptId: concept.id, stage: "technical", message: technical.issues.map((i) => i.message).join(" ; ") });

      // Assez bien, ou plus de tour permis, ou rien d'utile à corriger : on s'arrête.
      if (!critique || critique.score >= QUALITY_THRESHOLD || attempt === policy.maxRepairs) break;
      const ops = selectRepair(critique.critique);
      if (ops.length === 0) break;
      stage = "repair";
      const repaired = applyRepair(spec, ops, image !== null);
      for (const r of repaired.rejected) failures.push({ conceptId: concept.id, stage: "repair", message: `${r.op.op} refusée : ${r.reason}` });
      if (repaired.applied.length === 0) break;
      spec = repaired.spec;
      correction = repaired.regenerate;
      repairs = [...repairs, ...repaired.applied];
    }
  } catch (error) {
    if (isAbort(error, signal)) throw error;
    failures.push({ conceptId: concept.id, stage: error instanceof BudgetExceeded ? "budget" : stage, message: messageOf(error) });
    stop = error instanceof BudgetExceeded;
  }
  const best = bestVersion(versions);
  return { best: best && { ...best, versions: versions.length }, stop };
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
