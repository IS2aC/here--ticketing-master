import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { reviewCard } from "../agents/artCritic.ts";
import type { StructuredModel } from "../agents/structuredModel.ts";
import type { Critique } from "../contracts.ts";
import { toJpeg } from "../critique/raster.ts";
import { Budget, type CreativeBrief } from "../policy.ts";
import type { BenchBrief } from "./briefs.ts";
import type { BenchRow, Variant } from "./run.ts";

// Réévaluation du critique sur des cartes déjà produites et notées (ADR-006 § 10) : aucune image générée, un
// appel par carte. Les deux versions sont jugées de la même façon, sans concept ni spec (à l'aveugle aussi
// pour le critique). Les notes par critère sont gardées : on peut comparer des pondérations sans repayer.

export interface Rescored {
  readonly id: string;
  readonly variant: Variant;
  readonly scores: Critique["scores"] | null;
  readonly error: string | null;
}

export async function recritic(
  rows: readonly BenchRow[],
  briefs: readonly BenchBrief[],
  dir: string,
  model: StructuredModel,
  concurrency = 4,
  log: (line: string) => void = () => {},
): Promise<Rescored[]> {
  const byId = new Map(briefs.map((b) => [b.id, b]));
  const queue = rows.flatMap((row) => (["v1", "v2"] as const).flatMap((variant) => (row[variant].file && byId.has(row.id) ? [{ row, variant }] : [])));
  const out: Rescored[] = [];
  async function worker() {
    for (let item = queue.shift(); item; item = queue.shift()) {
      const b = byId.get(item.row.id)!;
      const brief: CreativeBrief = { eventId: `bench-${b.id}`, facts: b.facts, intent: b.intent, mode: "express", portrait: false };
      try {
        const jpeg = await toJpeg(readFileSync(join(dir, item.row[item.variant].file!)), 720, 0.85);
        const { critique } = await reviewCard(brief, null, jpeg, model, new Budget({ maxLlmCalls: 1, maxImageCalls: 0 }));
        out.push({ id: item.row.id, variant: item.variant, scores: critique.scores, error: null });
      } catch (error) {
        out.push({ id: item.row.id, variant: item.variant, scores: null, error: error instanceof Error ? error.message : String(error) });
      }
      log(`${item.row.id} ${item.variant}`);
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));
  writeFileSync(join(dir, "critiques.json"), JSON.stringify(out, null, 2));
  return out;
}
