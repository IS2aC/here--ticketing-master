// Le service d'images n'accepte qu'une génération à la fois par serveur (protection contre les doubles clics,
// server/imageGeneration/handler.ts) et répond « busy » aux autres. Le studio fait donc la queue : ses jobs
// parallèles (CARD_STUDIO_MAX_CONCURRENT > 1) attendent leur tour au lieu d'échouer, et un « busy » venu d'une
// génération V1 dans le même processus est réessayé quelques fois.

/** File d'attente : une tâche à la fois, dans l'ordre d'arrivée ; une annulation pendant l'attente l'abandonne. */
export function createQueue() {
  let tail: Promise<unknown> = Promise.resolve();
  return function run<T>(task: () => Promise<T>, signal?: AbortSignal): Promise<T> {
    const result = tail.then(() => {
      signal?.throwIfAborted();
      return task();
    });
    tail = result.catch(() => undefined);
    return result;
  };
}

const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => (clearTimeout(timer), reject(signal.reason)), { once: true });
  });

/** Réessaie tant que `isBusy(résultat)`, après chaque attente de `waits` (ms) ; renvoie le dernier résultat. */
export async function retryWhileBusy<T>(
  call: () => Promise<T>,
  isBusy: (result: T) => boolean,
  signal?: AbortSignal,
  waits: readonly number[] = [2_000, 4_000, 8_000],
): Promise<T> {
  let result = await call();
  for (const ms of waits) {
    if (!isBusy(result)) break;
    await wait(ms, signal);
    result = await call();
  }
  return result;
}
