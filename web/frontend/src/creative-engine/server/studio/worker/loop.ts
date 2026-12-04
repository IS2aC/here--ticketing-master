import "server-only";
import { SAMPLE_GUEST } from "@/lib/card/data";
import { tableText } from "@/lib/card/layout";
import { studioEnabled } from "../config.ts";
import { designCards } from "../pipeline.ts";
import { studioPorts } from "../ports.ts";
import { studioApi } from "./api.ts";
import { runJob } from "./runner.ts";

// Worker du studio (ADR-005) : lancé au démarrage du serveur Next quand STUDIO_WORKER=true (service
// here-studio-worker, même image que le frontend). Il réclame les jobs à l'API, un par boucle.
//
//   STUDIO_WORKER_TOKEN            jeton partagé avec l'API (obligatoire)
//   CARD_STUDIO_MAX_CONCURRENT     jobs en parallèle dans ce processus (1 à 4, défaut 1)
//   CARD_STUDIO_TIMEOUT_SECONDS    durée maximale d'un job (60 à 1800, défaut 480)

type Env = Readonly<Record<string, string | undefined>>;

const POLL_MS = 5_000;
const BACKOFF_MS = 30_000;
const HEARTBEAT_MS = 20_000;

const bounded = (raw: string | undefined, min: number, max: number, fallback: number) => {
  const value = Number(raw);
  return Number.isFinite(value) && raw?.trim() ? Math.min(max, Math.max(min, Math.round(value))) : fallback;
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function startStudioWorker(env: Env = process.env): { stop: () => void } | null {
  const token = env.STUDIO_WORKER_TOKEN?.trim();
  if (!studioEnabled(env) || !token) {
    console.warn("Studio V2 · worker non démarré : CARD_STUDIO_ENABLED et STUDIO_WORKER_TOKEN sont requis");
    return null;
  }
  const api = studioApi(env.API_URL ?? "http://localhost:8000", token);
  const concurrency = bounded(env.CARD_STUDIO_MAX_CONCURRENT, 1, 4, 1);
  const deps = {
    api,
    ports: studioPorts,
    design: designCards,
    sample: { name: SAMPLE_GUEST.guestName, table: tableText(SAMPLE_GUEST.seat, SAMPLE_GUEST.category) },
    timeoutMs: bounded(env.CARD_STUDIO_TIMEOUT_SECONDS, 60, 1800, 480) * 1000,
    heartbeatMs: HEARTBEAT_MS,
  };
  let stopped = false;
  const loop = async (n: number) => {
    while (!stopped) {
      try {
        const job = await api.claim();
        if (!job) {
          await sleep(POLL_MS);
          continue;
        }
        console.info(`Studio V2 · boucle ${n} · job ${job.id} (${job.mode})`);
        await runJob(job, deps);
      } catch (error) {
        console.error(`Studio V2 · boucle ${n} : ${error instanceof Error ? error.message : error}`);
        await sleep(BACKOFF_MS);
      }
    }
  };
  for (let n = 1; n <= concurrency; n++) void loop(n);
  console.info(`Studio V2 · worker démarré (${concurrency} en parallèle)`);
  return { stop: () => void (stopped = true) };
}
