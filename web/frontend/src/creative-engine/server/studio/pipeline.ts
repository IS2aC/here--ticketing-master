import "server-only";
import type { CreativeDocument, ImageAsset } from "../../domain/document/types.ts";
import type { GuestSample } from "../../host/guestFields.ts";
import { SEAL_ASSET_KEY } from "../../host/guestFields.ts";
import { direct } from "./agents/artDirector.ts";
import { planDesign } from "./agents/designPlanner.ts";
import { writeAssetPrompt } from "./agents/promptArchitect.ts";
import { AgentError, type StructuredModel } from "./agents/structuredModel.ts";
import { imageSize } from "./composition/assetPlacement.ts";
import { CompileError, compileWithContrast, type CompileReport } from "./composition/compileDesign.ts";
import { planLayout } from "./composition/layouts.ts";
import { renderPreview } from "./composition/preview.ts";
import { prepareServerCanvas } from "./composition/serverCanvas.ts";
import type { Concept, DesignSpec } from "./contracts.ts";
import { Budget, BudgetExceeded, resolvePolicy, type CreativeBrief } from "./policy.ts";

// Chaîne du studio V2, phase 3 : concepts → spec → image → carte compilée et rendue. Pas encore de critique ni
// de classement (phase 4), ni de job durable (phase 5) : un appel, un résultat. Un concept qui échoue n'arrête
// pas les autres ; une annulation arrête tout.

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
  readonly images: ImageGenerator;
  /** Octets du sceau d'aperçu (here/sceau-apercu.png), pour le rendu. */
  readonly seal: () => Promise<Uint8Array>;
  /** Dimensions d'une image générée (le fournisseur ne les donne pas toujours). */
  readonly measure: (bytes: Uint8Array) => Promise<{ width: number; height: number }>;
}

export interface Candidate {
  readonly concept: Concept;
  readonly spec: DesignSpec;
  readonly document: CreativeDocument;
  readonly report: CompileReport;
  /** Aperçu PNG 1080 × 1350, invité d'exemple compris. */
  readonly preview: Buffer;
  /** Fichiers des images du document, par clé de ressource (à stocker avec le document choisi). */
  readonly files: ReadonlyMap<string, GeneratedImage>;
  /** Prompt envoyé au fournisseur d'images, pour le journal du job. */
  readonly imagePrompt: string | null;
}

export interface Failure {
  readonly conceptId: string | null;
  readonly stage: "direction" | "planning" | "prompt" | "image" | "composition" | "budget";
  readonly message: string;
}

export interface StudioResult {
  readonly status: "completed" | "failed" | "unsupported";
  readonly candidates: readonly Candidate[];
  readonly failures: readonly Failure[];
  readonly usage: { readonly llm: number; readonly images: number };
  /** Brief refusé par la politique : la raison, et la V1 prend le relais. */
  readonly reason: string | null;
}

const isAbort = (error: unknown, signal?: AbortSignal) =>
  signal?.aborted === true || (error instanceof AgentError && error.code === "aborted");

export async function designCards(brief: CreativeBrief, sample: GuestSample, ports: StudioPorts, signal?: AbortSignal): Promise<StudioResult> {
  const policy = resolvePolicy(brief);
  const budget = new Budget(policy);
  if (!policy.supported) return { status: "unsupported", candidates: [], failures: [], usage: budget.used, reason: policy.reason };
  prepareServerCanvas();

  const failures: Failure[] = [];
  let concepts: Concept[];
  try {
    concepts = await direct(brief, policy, ports.model, budget, signal);
  } catch (error) {
    if (isAbort(error, signal)) throw error;
    return { status: "failed", candidates: [], failures: [{ conceptId: null, stage: "direction", message: messageOf(error) }], usage: budget.used, reason: null };
  }

  const seal = await ports.seal();
  const candidates: Candidate[] = [];
  for (const concept of concepts) {
    signal?.throwIfAborted();
    let stage: Failure["stage"] = "planning";
    try {
      const wantsImage = concept.layout !== "type-first";
      let spec = await planDesign(brief, concept, ports.model, budget, { hasImage: wantsImage, signal });
      const plan = planLayout(spec, spec.assets.length > 0);

      let imagePrompt: string | null = null;
      let background: ImageAsset | null = null;
      const files = new Map<string, GeneratedImage>();
      if (spec.assets.length > 0 && plan.image) {
        stage = "prompt";
        imagePrompt = await writeAssetPrompt(brief, concept, spec, plan, policy, ports.model, budget, signal);
        stage = "image";
        const image = await ports.images.generate({ prompt: imagePrompt, size: imageSize(plan, ports.images.sizes) }, budget, signal);
        const { width, height } = await ports.measure(image.bytes);
        const key = `studio/${concept.id}/${spec.assets[0]!.id}`;
        files.set(key, image);
        background = { kind: "image", mimeType: image.mimeType, width, height, source: { type: "local", key }, provenance: "ai" };
      }

      stage = "composition";
      const bytesOf = async (_id: string, asset: ImageAsset) =>
        asset.source.key === SEAL_ASSET_KEY ? seal : (files.get(asset.source.key)?.bytes ?? null);
      const input = { facts: brief.facts, sample, background };
      let compiled;
      try {
        compiled = await compileWithContrast(spec, input, bytesOf);
      } catch (error) {
        if (!(error instanceof CompileError)) throw error;
        // Une réparation : le Design Planner reçoit la raison (textes trop longs pour la famille, police…).
        stage = "planning";
        spec = await planDesign(brief, concept, ports.model, budget, { hasImage: background !== null, previous: spec, problems: [error.message], signal });
        stage = "composition";
        compiled = await compileWithContrast(spec, input, bytesOf);
      }
      const preview = await renderPreview(compiled.document, bytesOf);
      candidates.push({ concept, spec, document: compiled.document, report: compiled.report, preview, files, imagePrompt });
    } catch (error) {
      if (isAbort(error, signal)) throw error;
      failures.push({ conceptId: concept.id, stage: error instanceof BudgetExceeded ? "budget" : stage, message: messageOf(error) });
      if (error instanceof BudgetExceeded) break;
    }
  }
  return { status: candidates.length > 0 ? "completed" : "failed", candidates, failures, usage: budget.used, reason: null };
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
