import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { MARIAGE, SAMPLE } from "./__fixtures__/specs.ts";

vi.mock("server-only", () => ({}));

// Essai RÉEL du studio (fournisseurs de web/.env) : consomme des crédits. Ne tourne que sur demande :
//   STUDIO_LIVE=<dossier de sortie> npx vitest run pipeline.live
// Mode express : 5 appels LLM (critique comprise) et 1 image au plus.

const OUT = process.env.STUDIO_LIVE;

describe.skipIf(!OUT)("studio V2, essai réel", () => {
  it("une carte express", async () => {
    process.loadEnvFile(join(process.cwd(), "../.env"));
    const { designCards } = await import("./pipeline.ts");
    const { studioPorts } = await import("./ports.ts");
    const started = Date.now();
    const result = await designCards(
      { eventId: "essai", facts: MARIAGE, intent: "Pagne kente et or, chic et lumineux.", mode: "express", portrait: false },
      SAMPLE,
      studioPorts(),
    );
    const seconds = Math.round((Date.now() - started) / 1000);
    mkdirSync(OUT!, { recursive: true });
    for (const c of result.candidates) {
      writeFileSync(join(OUT!, `reel-${c.concept.id}.png`), c.preview);
      for (const [key, file] of c.files) writeFileSync(join(OUT!, `reel-${key.replaceAll("/", "_")}.${file.mimeType.split("/")[1]}`), file.bytes);
    }
    const summary = {
      seconds,
      status: result.status,
      quality: result.quality,
      usage: result.usage,
      failures: result.failures,
      candidates: result.candidates.map((c) => ({ concept: c.concept, spec: c.spec, report: c.report, technical: c.technical, review: c.review, imagePrompt: c.imagePrompt })),
    };
    writeFileSync(join(OUT!, "reel.json"), JSON.stringify(summary, null, 2));
    expect(result.usage.llm).toBeLessThanOrEqual(5);
    expect(result.usage.images).toBeLessThanOrEqual(1);
  }, 300_000);
});
