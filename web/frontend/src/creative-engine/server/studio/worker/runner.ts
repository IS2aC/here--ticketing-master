import "server-only";
import { ZodError } from "zod";
import type { GuestSample } from "../../../host/guestFields.ts";
import { toJpeg } from "../critique/raster.ts";
import type { designCards as DesignCards, StudioPorts, StudioResult, StudioStage } from "../pipeline.ts";
import { StudioUnavailable } from "../ports.ts";
import type { ClaimedJob, StudioApi, StudioFile, Usage } from "./api.ts";
import { creativeBrief } from "./brief.ts";

// Exécution d'un job réclamé : le brief stocké devient un CreativeBrief, la chaîne tourne sous un délai et une
// annulation, le worker bat régulièrement (bail, étape, usage), et le résultat part à l'API avec les fichiers
// (aperçus en JPEG, images générées). Les messages d'erreur rendus à l'organisateur sont génériques ; le détail
// reste dans les journaux, sans donnée de l'événement.

export interface RunnerDeps {
  readonly api: StudioApi;
  readonly ports: () => StudioPorts;
  readonly design: typeof DesignCards;
  /** Invité d'exemple de l'aperçu : toujours fictif (le critique ne voit jamais un vrai nom). */
  readonly sample: GuestSample;
  readonly timeoutMs: number;
  readonly heartbeatMs: number;
  readonly log?: (message: string) => void;
}

export type JobOutcome = "completed" | "failed" | "cancelled";

export const PUBLIC_ERRORS = {
  brief: "La demande n'a pas pu être lue. Relancez une création.",
  unavailable: "Le studio n'est pas disponible pour le moment. Utilisez « Créer avec l'IA ».",
  empty: "Aucune carte n'a passé nos contrôles. Relancez, ou utilisez « Créer avec l'IA ».",
  timeout: "La création a pris trop de temps. Relancez, ou utilisez « Créer avec l'IA ».",
  unexpected: "La création a échoué. Relancez, ou utilisez « Créer avec l'IA ».",
} as const;

const EXTENSIONS = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;

/** Résultat stocké dans card_studio_jobs.result, et ses fichiers. */
export async function serialize(result: StudioResult): Promise<{ result: unknown; files: StudioFile[] }> {
  const files: StudioFile[] = [];
  const candidates = [];
  for (const [i, c] of result.candidates.entries()) {
    const preview = `carte-${i}.jpg`;
    files.push({ name: preview, bytes: await toJpeg(c.preview, 1080, 0.85) });
    // Images du document : une par ressource locale ; l'éditeur les range ensuite sous leur empreinte.
    const images: Record<string, string> = {};
    let n = 0;
    for (const [assetId, asset] of Object.entries(c.document.assets)) {
      if (asset.source.type !== "local") continue;
      const file = c.files.get(asset.source.key);
      if (!file) continue;
      const name = `image-${i}-${n++}.${EXTENSIONS[file.mimeType]}`;
      files.push({ name, bytes: file.bytes });
      images[assetId] = name;
    }
    candidates.push({
      name: c.concept.name,
      rationale: c.concept.rationale,
      layout: c.spec.layout,
      score: c.review?.score ?? null,
      summary: c.review?.critique.summary ?? null,
      preview,
      document: c.document,
      images,
    });
  }
  return {
    result: {
      quality: result.quality,
      candidates,
      // Public : l'étape seulement ; les messages détaillés restent dans les journaux du worker.
      failures: result.failures.map((f) => ({ conceptId: f.conceptId, stage: f.stage })),
    },
    files,
  };
}

export async function runJob(job: ClaimedJob, deps: RunnerDeps): Promise<JobOutcome> {
  const log = deps.log ?? ((m: string) => console.info(m));
  const controller = new AbortController();
  let stage: StudioStage = "directing";
  let usage: Usage = { llm: 0, images: 0 };
  let cancelled = false;
  let timedOut = false;

  // Battements en série : un seul en vol, le dernier état part toujours.
  let beating: Promise<void> = Promise.resolve();
  const beat = () => {
    beating = beating.then(async () => {
      try {
        if (await deps.api.heartbeat(job.id, stage, usage)) {
          cancelled = true;
          controller.abort();
        }
      } catch (error) {
        log(`Studio V2 · job ${job.id} · battement en échec : ${error instanceof Error ? error.message : error}`);
      }
    });
  };
  const interval = setInterval(beat, deps.heartbeatMs);
  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, deps.timeoutMs);
  const finish = async (outcome: JobOutcome, send: () => Promise<void>): Promise<JobOutcome> => {
    clearInterval(interval);
    clearTimeout(timeout);
    await beating;
    try {
      await send();
    } catch (error) {
      log(`Studio V2 · job ${job.id} · résultat refusé : ${error instanceof Error ? error.message : error}`);
    }
    log(`Studio V2 · job ${job.id} · ${outcome} · ${usage.llm} appels LLM, ${usage.images} images`);
    return outcome;
  };

  let brief;
  try {
    brief = creativeBrief(job.event_id, job.mode, job.brief);
  } catch (error) {
    if (!(error instanceof ZodError)) throw error;
    return finish("failed", () => deps.api.fail(job.id, usage, PUBLIC_ERRORS.brief));
  }

  let result: StudioResult;
  try {
    const ports = deps.ports();
    result = await deps.design(brief, deps.sample, ports, controller.signal, (next, used) => {
      usage = used;
      if (next !== stage) {
        stage = next;
        beat();
      }
    });
  } catch (error) {
    if (cancelled) return finish("cancelled", () => deps.api.fail(job.id, usage, "annulé", { cancelled: true }));
    if (timedOut) return finish("failed", () => deps.api.fail(job.id, usage, PUBLIC_ERRORS.timeout));
    const unavailable = error instanceof StudioUnavailable;
    log(`Studio V2 · job ${job.id} · échec : ${error instanceof Error ? error.message : error}`);
    return finish("failed", () => deps.api.fail(job.id, usage, unavailable ? PUBLIC_ERRORS.unavailable : PUBLIC_ERRORS.unexpected));
  }
  usage = result.usage;
  for (const f of result.failures) log(`Studio V2 · job ${job.id} · ${f.conceptId ?? "direction"} · ${f.stage} : ${f.message}`);

  if (result.status === "unsupported")
    return finish("failed", () => deps.api.fail(job.id, usage, result.reason ?? PUBLIC_ERRORS.unavailable));
  const { result: stored, files } = await serialize(result);
  if (result.status === "failed") return finish("failed", () => deps.api.fail(job.id, usage, PUBLIC_ERRORS.empty, { result: stored }));
  return finish(cancelled ? "cancelled" : "completed", () => deps.api.complete(job.id, usage, stored, files));
}
