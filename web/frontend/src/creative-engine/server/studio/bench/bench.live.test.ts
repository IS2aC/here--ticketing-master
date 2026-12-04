import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

// Banc d'essai RÉEL V1 / V2 (fournisseurs de web/.env) : consomme des crédits. Ne tourne que sur demande.
//
//   STUDIO_BENCH=<dossier> npx vitest run bench.live
//     24 briefs (ou STUDIO_BENCH_ONLY=<n> premiers), 3 à la fois (STUDIO_BENCH_CONCURRENCY). Par brief, au plus :
//     V1 1 image + 1 critique ; V2 5 appels LLM + 1 image. Un essai interrompu reprend où il s'est arrêté.
//     Produit results.json, v1/, v2/, et noter.html (à ouvrir dans un navigateur, notation à l'aveugle).
//
//   STUDIO_CALIBRATE=<dossier> npx vitest run bench.live
//     Lit results.json, cle.json et notes.json (téléchargé depuis noter.html), écrit rapport.md. Gratuit.

const BENCH = process.env.STUDIO_BENCH;
const CALIBRATE = process.env.STUDIO_CALIBRATE;

describe.skipIf(!BENCH)("banc d'essai réel V1 / V2", () => {
  it("produit les cartes et la page de notation", async () => {
    process.loadEnvFile(join(process.cwd(), "../.env"));
    const { BENCH_BRIEFS } = await import("./briefs.ts");
    const { runBench } = await import("./run.ts");
    const { designCards } = await import("../pipeline.ts");
    const { studioPorts } = await import("../ports.ts");
    const { SAMPLE_GUEST } = await import("@/lib/card/data");
    const { tableText } = await import("@/lib/card/layout");
    const only = Number(process.env.STUDIO_BENCH_ONLY) || BENCH_BRIEFS.length;
    const started = Date.now();
    const rows = await runBench(
      BENCH_BRIEFS.slice(0, only),
      {
        ports: studioPorts(),
        design: (brief, sample, ports) => designCards(brief, sample, ports),
        sample: { name: SAMPLE_GUEST.guestName, table: tableText(SAMPLE_GUEST.seat, SAMPLE_GUEST.category) },
        log: (line) => console.log(`banc · ${line}`),
      },
      BENCH!,
      Number(process.env.STUDIO_BENCH_CONCURRENCY) || 3,
    );
    const usage = rows.reduce((u, r) => ({ llm: u.llm + r.v1.usage.llm + r.v2.usage.llm, images: u.images + r.v1.usage.images + r.v2.usage.images }), { llm: 0, images: 0 });
    console.log(`banc · ${rows.length} briefs en ${Math.round((Date.now() - started) / 1000)} s · ${usage.llm} appels LLM, ${usage.images} images (essai complet)`);
    expect(rows.length).toBe(only);
  }, 3_600_000);
});

describe.skipIf(!CALIBRATE)("dépouillement du banc", () => {
  it("écrit rapport.md", async () => {
    const { calibrate, reportMarkdown } = await import("./calibrate.ts");
    const { QUALITY_THRESHOLD } = await import("../contracts.ts");
    const read = (name: string) => JSON.parse(readFileSync(join(CALIBRATE!, name), "utf8"));
    const report = calibrate(read("results.json"), read("cle.json"), read("notes.json"));
    writeFileSync(join(CALIBRATE!, "rapport.md"), reportMarkdown(report, QUALITY_THRESHOLD));
    writeFileSync(join(CALIBRATE!, "rapport.json"), JSON.stringify(report, null, 2));
    console.log(reportMarkdown(report, QUALITY_THRESHOLD));
  });
});
