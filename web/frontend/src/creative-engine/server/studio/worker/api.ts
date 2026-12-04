import type { StudioStage } from "../pipeline.ts";

// Client des routes /internal/studio de l'API (ADR-005) : le worker ne touche jamais la base lui-même.

export interface ClaimedJob {
  readonly id: string;
  readonly event_id: string;
  readonly mode: "express" | "studio";
  readonly brief: unknown;
  readonly lease_seconds: number;
}

export interface Usage {
  readonly llm: number;
  readonly images: number;
}

export interface StudioFile {
  readonly name: string;
  readonly bytes: Uint8Array;
}

export interface StudioApi {
  claim(): Promise<ClaimedJob | null>;
  /** true : l'organisateur a annulé (ou le job n'est plus à ce worker) : il faut s'arrêter. */
  heartbeat(jobId: string, stage: StudioStage, usage: Usage): Promise<boolean>;
  complete(jobId: string, usage: Usage, result: unknown, files: readonly StudioFile[]): Promise<void>;
  fail(jobId: string, usage: Usage, error: string, options?: { cancelled?: boolean; result?: unknown }): Promise<void>;
}

export class StudioApiError extends Error {
  constructor(
    readonly status: number,
    path: string,
  ) {
    super(`API du studio : ${path} → ${status}`);
    this.name = "StudioApiError";
  }
}

export function studioApi(baseUrl: string, token: string, fetchImpl: typeof fetch = fetch): StudioApi {
  const call = async (path: string, body?: unknown): Promise<Response> => {
    const response = await fetchImpl(new URL(`/internal/studio${path}`, baseUrl), {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Studio-Token": token },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(60_000),
    });
    if (!response.ok && response.status !== 204) throw new StudioApiError(response.status, path);
    return response;
  };
  return {
    async claim() {
      const response = await call("/claim");
      return response.status === 204 ? null : ((await response.json()) as ClaimedJob);
    },
    async heartbeat(jobId, stage, usage) {
      const response = await call(`/jobs/${encodeURIComponent(jobId)}/heartbeat`, { stage, usage });
      return ((await response.json()) as { cancel: boolean }).cancel;
    },
    async complete(jobId, usage, result, files) {
      await call(`/jobs/${encodeURIComponent(jobId)}/complete`, {
        usage,
        result,
        files: files.map((f) => ({ name: f.name, data: Buffer.from(f.bytes).toString("base64") })),
      });
    },
    async fail(jobId, usage, error, options = {}) {
      await call(`/jobs/${encodeURIComponent(jobId)}/fail`, {
        usage,
        error: error.slice(0, 500),
        cancelled: options.cancelled ?? false,
        result: options.result ?? null,
      });
    },
  };
}
