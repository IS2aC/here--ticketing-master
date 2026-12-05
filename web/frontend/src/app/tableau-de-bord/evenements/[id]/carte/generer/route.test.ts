import { beforeEach, describe, expect, it, vi } from "vitest";
import type { EventOut } from "@/lib/events";

// Invariant de Creative Engine V2 (docs/here-creative-engine-v2/AUDIT.md) : pour un hommage, aucune photo ne
// part chez le fournisseur d'images. Le portrait est posé par l'éditeur ; la route ne transmet que sa place.

vi.mock("server-only", () => ({}));

const event: EventOut = {
  id: "evt-1",
  title: "Hommage à Jean Kouadio",
  type: "funerailles",
  status: "active",
  starts_at: "2027-03-20T09:00:00Z",
  duration_minutes: null,
  location_name: "Église Saint-Jacques",
  location_address: "Les Deux Plateaux, Cocody",
  expected_guests: null,
  dress_code: "Dress code Libre",
  theme: null,
  colors: [],
  description: null,
  categories: [],
  stats: { arrived: 0, guests: 0, confirmed: 0, declined: 0, pending: 0 },
  created_at: "2027-01-01T00:00:00Z",
  updated_at: "2027-01-01T00:00:00Z",
  rsvp_deadline: null,
  track_entries: false,
  plan: "premium",
  usage: { name: "Premium", guests: 0, guest_limit: 200, ai_generations: 0, ai_limit: null, reminder_dates_limit: 5 },
};

type Reply = { status: number; body: unknown };
const generate = vi.fn<(body: unknown, signal?: AbortSignal) => Promise<Reply>>(async () => ({
  status: 200,
  body: { images: [], provider: "test", model: "test" },
}));

vi.mock("@/lib/events", async (original) => ({
  ...(await original<typeof import("@/lib/events")>()),
  getEvent: vi.fn(async () => event),
  countAiGeneration: vi.fn(async () => null),
}));
vi.mock("@/creative-engine/server/imageGeneration/service", () => ({
  imageGenerationService: () => ({
    capabilities: () => ({ status: 200, body: { sizes: ["4:5"], maxReferences: 4 } }),
    generate,
  }),
}));

const { POST } = await import("./route");

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);

function call(type: EventOut["type"], options: { photo?: boolean; portrait?: boolean } = {}) {
  event.type = type;
  const form = new FormData();
  form.append("prompt", "Lys blancs, ambiance sereine");
  if (options.photo) form.append("photos", new File([PNG], "portrait.png", { type: "image/png" }));
  if (options.portrait) form.append("portrait", "1");
  const request = new Request("http://here.test/tableau-de-bord/evenements/evt-1/carte/generer", { method: "POST", body: form });
  return POST(request, { params: Promise.resolve({ id: "evt-1" }) } as Parameters<typeof POST>[1]);
}

describe("génération d'une carte d'hommage", () => {
  beforeEach(() => generate.mockClear());

  it("refuse une photo jointe, sans appeler le fournisseur", async () => {
    const response = await call("funerailles", { photo: true });
    expect(response.status).toBe(400);
    expect(generate).not.toHaveBeenCalled();
  });

  it("avec un portrait posé par l'éditeur : réserve sa place, n'envoie aucune image", async () => {
    const response = await call("funerailles", { portrait: true });
    expect(response.status).toBe(200);
    expect(generate).toHaveBeenCalledOnce();
    const body = generate.mock.calls[0]![0] as { prompt: string; references: unknown[] };
    expect(body.references).toEqual([]);
    expect(body.prompt).toContain("médaillon");
    expect(body.prompt).toContain("ne dessine aucun personnage ni visage");
  });

  it("hors hommage, la photo part bien comme référence (le test ci-dessus n'est pas vide)", async () => {
    const response = await call("mariage", { photo: true });
    expect(response.status).toBe(200);
    const body = generate.mock.calls[0]![0] as { references: unknown[] };
    expect(body.references).toHaveLength(1);
  });
});

describe("offre de l'événement", () => {
  it("refuse sans appeler le fournisseur quand l'offre n'a plus de cartes IA", async () => {
    const { countAiGeneration } = await import("@/lib/events");
    vi.mocked(countAiGeneration).mockResolvedValueOnce("Vous avez utilisé les 3 cartes IA de l'offre Essentiel.");
    generate.mockClear();
    const response = await call("mariage");
    expect(response.status).toBe(409);
    expect(((await response.json()) as { error: { message: string } }).error.message).toContain("3 cartes IA");
    expect(generate).not.toHaveBeenCalled();
  });
});
