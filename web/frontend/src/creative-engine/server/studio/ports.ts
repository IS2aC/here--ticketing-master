import "server-only";
import { loadImage } from "skia-canvas";
import { proposalsConfig } from "@/lib/card/proposals";
import { DEFAULT_QR_STYLE, SAMPLE_QR_VALUE } from "@/lib/card/qr";
import { sampleSeal, sampleStubQr } from "@/lib/card/sampleSeal";
import { imageGenerationService } from "../imageGeneration/service.ts";
import type { ImageGenerationErrorBody, ImageGenerationResponse } from "../../integrations/ai/contract.ts";
import { createChatModel, type StructuredModel } from "./agents/structuredModel.ts";
import { createQueue, retryWhileBusy } from "./imageQueue.ts";
import type { ImageGenerator, StudioPorts } from "./pipeline.ts";

// Ports réels du studio V2 : les fournisseurs déjà configurés pour la V1.
//   - texte : CARD_AI_* (lib/card/proposals.ts), modèle remplaçable par CARD_STUDIO_LLM_MODEL ;
//   - vision (Art Critic) : CARD_STUDIO_VISION_MODEL, sinon le modèle du studio ;
//   - images : IMAGE_* (server/imageGeneration), le même service que « Créer avec l'IA ».

export class StudioUnavailable extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StudioUnavailable";
  }
}

export function studioModel(env: Readonly<Record<string, string | undefined>> = process.env): StructuredModel {
  const config = proposalsConfig();
  if (!config) throw new StudioUnavailable("Aucun modèle de langage configuré (CARD_AI_PROVIDER)");
  const model = env.CARD_STUDIO_LLM_MODEL?.trim() || config.model;
  return createChatModel({ ...config, model });
}

/** Modèle de vision de l'Art Critic : CARD_STUDIO_VISION_MODEL, sinon le modèle du studio (qui doit lire les images). */
export function studioCritic(env: Readonly<Record<string, string | undefined>> = process.env): StructuredModel {
  const config = proposalsConfig();
  if (!config) throw new StudioUnavailable("Aucun modèle de langage configuré (CARD_AI_PROVIDER)");
  const model = env.CARD_STUDIO_VISION_MODEL?.trim() || env.CARD_STUDIO_LLM_MODEL?.trim() || config.model;
  return createChatModel({ ...config, model });
}

/** Une génération d'image à la fois pour tout le studio (le service refuse les autres). */
const imageTurn = createQueue();

export function studioImages(): ImageGenerator {
  const service = imageGenerationService();
  const capabilities = service.capabilities().body as { enabled: boolean; sizes: string[] };
  if (!capabilities.enabled) throw new StudioUnavailable("Aucun fournisseur d'images configuré (IMAGE_PROVIDER)");
  return {
    sizes: capabilities.sizes,
    async generate({ prompt, size }, budget, signal) {
      budget.reserve("image");
      const reply = await imageTurn(
        () => retryWhileBusy(() => service.generate({ prompt, size, count: 1, noText: true, references: [] }, signal), (r) => r.status === 429 && (r.body as ImageGenerationErrorBody).error.code === "busy", signal),
        signal,
      );
      if (reply.status !== 200) throw new Error(`Génération d'image : ${(reply.body as ImageGenerationErrorBody).error.code}`);
      const image = (reply.body as ImageGenerationResponse).images[0];
      if (!image) throw new Error("Génération d'image : aucune image");
      return { bytes: Buffer.from(image.data, "base64"), mimeType: image.mimeType };
    },
  };
}

/** Sceau d'aperçu : le QR d'exemple sur le sceau Here!, comme dans l'éditeur. */
async function previewSeal(): Promise<Uint8Array> {
  return new Uint8Array(await (await sampleSeal(DEFAULT_QR_STYLE)).arrayBuffer());
}

/** QR d'aperçu du talon de billet (cartes V2). */
async function previewStubQr(): Promise<Uint8Array> {
  return new Uint8Array(await (await sampleStubQr(DEFAULT_QR_STYLE)).arrayBuffer());
}

export function studioPorts(): StudioPorts {
  return {
    model: studioModel(),
    critic: studioCritic(),
    images: studioImages(),
    seal: previewSeal,
    stubQr: previewStubQr,
    sealQr: SAMPLE_QR_VALUE,
    measure: async (bytes) => {
      const image = await loadImage(Buffer.from(bytes));
      return { width: image.width, height: image.height };
    },
  };
}
