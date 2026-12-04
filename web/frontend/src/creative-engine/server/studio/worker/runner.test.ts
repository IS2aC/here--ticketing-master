import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";
import { MARIAGE, SAMPLE } from "../__fixtures__/specs.ts";
import type { Candidate, StudioPorts, StudioResult } from "../pipeline.ts";
import type { ClaimedJob, StudioApi } from "./api.ts";
import { storedBrief } from "./brief.ts";

vi.mock("server-only", () => ({}));
const { runJob, serialize, PUBLIC_ERRORS } = await import("./runner.ts");
const { StudioUnavailable } = await import("../ports.ts");

// Worker du studio : un job réclamé, exécuté avec une chaîne et une API simulées.

type Call = { kind: string; args: unknown[] };

function fakeApi(cancelAfter = Infinity): StudioApi & { calls: Call[] } {
  const calls: Call[] = [];
  let beats = 0;
  return {
    calls,
    claim: async () => null,
    heartbeat: async (...args) => {
      calls.push({ kind: "heartbeat", args });
      return ++beats > cancelAfter;
    },
    complete: async (...args) => void calls.push({ kind: "complete", args }),
    fail: async (...args) => void calls.push({ kind: "fail", args }),
  };
}

const job = (brief: unknown = storedBrief(MARIAGE, "Kente et or", false)): ClaimedJob => ({
  id: "job-1",
  event_id: "evt-1",
  mode: "express",
  brief,
  lease_seconds: 90,
});

const ports = () => ({}) as StudioPorts;
const deps = (api: StudioApi, design: (...args: never[]) => Promise<StudioResult>, overrides = {}) => ({
  api,
  ports,
  design: design as never,
  sample: SAMPLE,
  timeoutMs: 5_000,
  heartbeatMs: 1_000,
  log: () => {},
  ...overrides,
});

async function candidate(): Promise<Candidate> {
  const preview = await sharp({ create: { width: 1080, height: 1350, channels: 3, background: "#111111" } }).png().toBuffer();
  const background = await sharp({ create: { width: 64, height: 80, channels: 3, background: "#C9A24A" } }).jpeg().toBuffer();
  return {
    concept: { id: "kente-or", name: "Kente et or", rationale: "Le pagne, en matière.", styleIds: ["art-direction/quiet-luxury"], layout: "full-bleed", palette: ["#111111", "#C9A24A"], visualMotif: "Kente", mood: [] },
    spec: { layout: "full-bleed" } as Candidate["spec"],
    document: {
      assets: {
        fond: { kind: "image", mimeType: "image/jpeg", width: 64, height: 80, source: { type: "local", key: "studio/kente-or/fond-0" }, provenance: "ai" },
        sceau: { kind: "image", mimeType: "image/png", width: 260, height: 318, source: { type: "remote", key: "here/sceau-apercu.png" }, provenance: "template" },
      },
    } as unknown as Candidate["document"],
    report: {} as Candidate["report"],
    technical: { passed: true, issues: [] },
    review: { score: 6.8, critique: { summary: "Sobre." } as never },
    preview,
    files: new Map([["studio/kente-or/fond-0", { bytes: background, mimeType: "image/jpeg" as const }]]),
    imagePrompt: "prompt",
    version: 0,
    versions: 1,
    repairs: [],
  };
}

const completed = async (): Promise<StudioResult> => ({
  status: "completed",
  candidates: [await candidate()],
  quality: "below-threshold",
  failures: [{ conceptId: "autre", stage: "planning", message: "détail interne" }],
  usage: { llm: 4, images: 1 },
  reason: null,
});

describe("brief stocké", () => {
  it("fait l'aller-retour, et refuse une forme inattendue", async () => {
    const { creativeBrief } = await import("./brief.ts");
    const brief = creativeBrief("evt-1", "studio", storedBrief(MARIAGE, "  Kente\u0007 et or ", false));
    expect(brief).toMatchObject({ eventId: "evt-1", mode: "studio", intent: "Kente et or", portrait: false });
    expect(brief.facts.title).toBe(MARIAGE.title);
    expect(() => creativeBrief("e", "express", { ...storedBrief(MARIAGE, "", false), extra: 1 })).toThrow();
  });
});

describe("exécution d'un job", () => {
  it("rend les cartes, leurs aperçus et leurs images, sans les messages internes", async () => {
    const api = fakeApi();
    const design = vi.fn(async (_b: unknown, sample: unknown, _p: unknown, _s: unknown, progress: (s: string, u: object) => void) => {
      expect(sample).toEqual(SAMPLE);
      progress("planning", { llm: 1, images: 0 });
      return completed();
    });
    expect(await runJob(job(), deps(api, design as never))).toBe("completed");
    expect(api.calls.find((c) => c.kind === "heartbeat")?.args).toEqual(["job-1", "planning", { llm: 1, images: 0 }]);
    const complete = api.calls.find((c) => c.kind === "complete")!;
    const [id, usage, result, files] = complete.args as [string, object, { candidates: { images: object; preview: string }[]; failures: unknown[] }, { name: string; bytes: Uint8Array }[]];
    expect(id).toBe("job-1");
    expect(usage).toEqual({ llm: 4, images: 1 });
    expect(result.candidates[0]).toMatchObject({ name: "Kente et or", score: 6.8, summary: "Sobre.", preview: "carte-0.jpg", images: { fond: "image-0-0.jpg" } });
    expect(result.failures).toEqual([{ conceptId: "autre", stage: "planning" }]);
    expect(files.map((f) => f.name)).toEqual(["carte-0.jpg", "image-0-0.jpg"]);
    expect((await sharp(files[0]!.bytes).metadata()).format).toBe("jpeg");
  });

  it("s'arrête quand l'organisateur annule (signalé au battement)", async () => {
    const api = fakeApi(0);
    const design = (_b: unknown, _s: unknown, _p: unknown, signal: AbortSignal) =>
      new Promise<StudioResult>((_, reject) => signal.addEventListener("abort", () => reject(new Error("annulé"))));
    expect(await runJob(job(), deps(api, design as never, { heartbeatMs: 10 }))).toBe("cancelled");
    expect(api.calls.at(-1)).toMatchObject({ kind: "fail", args: ["job-1", { llm: 0, images: 0 }, "annulé", { cancelled: true }] });
  });

  it("délai dépassé : échec avec un message clair", async () => {
    const api = fakeApi();
    const design = (_b: unknown, _s: unknown, _p: unknown, signal: AbortSignal) =>
      new Promise<StudioResult>((_, reject) => signal.addEventListener("abort", () => reject(new Error("abort"))));
    expect(await runJob(job(), deps(api, design as never, { timeoutMs: 20 }))).toBe("failed");
    expect(api.calls.at(-1)?.args[2]).toBe(PUBLIC_ERRORS.timeout);
  });

  it("brief illisible, studio non configuré, politique, aucune carte : échecs explicites", async () => {
    let api = fakeApi();
    await runJob(job({ facts: {} }), deps(api, completed));
    expect(api.calls.at(-1)?.args[2]).toBe(PUBLIC_ERRORS.brief);

    api = fakeApi();
    await runJob(job(), deps(api, completed, { ports: () => { throw new StudioUnavailable("pas de clé"); } }));
    expect(api.calls.at(-1)?.args[2]).toBe(PUBLIC_ERRORS.unavailable);

    api = fakeApi();
    const unsupported = async (): Promise<StudioResult> => ({ status: "unsupported", candidates: [], quality: null, failures: [], usage: { llm: 0, images: 0 }, reason: "Hommage avec portrait : la V1 pose le portrait." });
    await runJob(job(), deps(api, unsupported));
    expect(api.calls.at(-1)?.args[2]).toMatch(/Hommage avec portrait/);

    api = fakeApi();
    const empty = async (): Promise<StudioResult> => ({ status: "failed", candidates: [], quality: null, failures: [{ conceptId: null, stage: "direction", message: "x" }], usage: { llm: 1, images: 0 }, reason: null });
    await runJob(job(), deps(api, empty));
    const [, usage, message, options] = api.calls.at(-1)!.args as [string, object, string, { result: { failures: unknown[] } }];
    expect([usage, message]).toEqual([{ llm: 1, images: 0 }, PUBLIC_ERRORS.empty]);
    expect(options.result.failures).toEqual([{ conceptId: null, stage: "direction" }]);
  });

  it("serialize : une image par ressource locale, le sceau n'est pas recopié", async () => {
    const { files } = await serialize(await completed());
    expect(files).toHaveLength(2);
  });
});
