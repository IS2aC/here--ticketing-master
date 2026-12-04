import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PublicCard } from "./data";

// Invariant de Creative Engine V2 (docs/here-creative-engine-v2/AUDIT.md) : une carte validée donne N invitations
// sans aucun appel à un fournisseur d'IA. La validation n'échange qu'avec l'API Here!, et la carte de chaque
// invité est dessinée par Satori à partir du décor figé.

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/session", () => ({ getSessionToken: vi.fn(async () => "jeton-de-session") }));

const apiFetch = vi.fn<(path: string, init?: RequestInit) => Promise<Response>>();
vi.mock("@/lib/api", () => ({ apiFetch: (path: string, init?: RequestInit) => apiFetch(path, init) }));

const imageService = vi.fn();
vi.mock("@/creative-engine/server/imageGeneration/service", () => ({ imageGenerationService: imageService }));

const { POST: validate } = await import("@/app/tableau-de-bord/evenements/[id]/carte/valider/route");
const { GET: guestCard } = await import("@/app/i/[token]/carte.png/route");

const LAYOUT = {
  name: { x: 540, y: 760, size: 54, width: 760, color: "#1F1F1F", font: "serif", bold: true },
  table: null,
  qr: "bas-droite",
  qr_style: null,
} as const;

async function decor(format: "png" | "jpeg"): Promise<Buffer> {
  return sharp({ create: { width: 1080, height: 1350, channels: 3, background: "#F3E9D8" } })[format]().toBuffer();
}

const card: PublicCard = {
  code: "HX7K2P",
  event_type: "mariage",
  title: "Mariage d'Aïcha & Koffi",
  starts_at: "2027-03-20T15:00:00Z",
  duration_minutes: null,
  location_name: "Sofitel Abidjan Hôtel Ivoire",
  location_address: null,
  dress_code: null,
  guest_name: "Marie-Josée Kouassi",
  category: "VIP",
  seat: null,
  seats: 1,
  rsvp_status: "pending",
  attending_seats: null,
  rsvp_message: null,
  responses_open: true,
  responses_until: "2027-03-01T00:00:00Z",
  rsvp_deadline: null,
  card_title: null,
  card_palette: null,
  card_layout: LAYOUT,
};

// Appels réseau sortants. Satori charge son wasm par une URL data: : ce n'est pas un appel réseau.
const realFetch = globalThis.fetch;
let external: string[] = [];

beforeEach(() => {
  apiFetch.mockReset();
  imageService.mockReset();
  external = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    if (url.startsWith("data:")) return realFetch(input, init);
    external.push(url);
    throw new Error("aucun appel réseau hors de l'API Here!");
  });
});
afterEach(() => vi.restoreAllMocks());

describe("carte validée puis invitations, sans IA", () => {
  it("la validation n'échange qu'avec l'API Here!", async () => {
    apiFetch.mockImplementation(async (path) =>
      path.endsWith("/invitations") ? Response.json({ created: 120 }) : new Response(null, { status: 204 }),
    );
    const form = new FormData();
    form.append("decor", new Blob([new Uint8Array(await decor("png"))], { type: "image/png" }), "decor.png");
    form.append("layout", JSON.stringify(LAYOUT));
    const request = new Request("http://here.test/tableau-de-bord/evenements/evt-1/carte/valider", { method: "POST", body: form });

    const response = await validate(request, { params: Promise.resolve({ id: "evt-1" }) } as Parameters<typeof validate>[1]);

    expect(await response.json()).toEqual({ ok: true, created: 120 });
    expect(apiFetch.mock.calls.map(([path]) => path)).toEqual([
      "/v1/events/evt-1/card/background",
      "/v1/events/evt-1/card",
      "/v1/events/evt-1/invitations",
    ]);
    expect(imageService).not.toHaveBeenCalled();
    expect(external).toEqual([]);
  });

  it("la carte de chaque invité est dessinée par Satori, sans appel externe", async () => {
    const background = await decor("jpeg");
    apiFetch.mockImplementation(async (path) =>
      path.endsWith("/background") ? new Response(new Uint8Array(background)) : Response.json(card),
    );
    for (const token of ["jeton-invite-1", "jeton-invite-2", "jeton-invite-3"]) {
      const response = await guestCard(new Request(`http://here.test/i/${token}/carte.png`), {
        params: Promise.resolve({ token }),
      } as Parameters<typeof guestCard>[1]);
      expect(response.status).toBe(200);
      expect((await sharp(Buffer.from(await response.arrayBuffer())).metadata()).width).toBe(1080);
    }
    expect(apiFetch.mock.calls.every(([path]) => path.startsWith("/v1/invitations/"))).toBe(true);
    expect(imageService).not.toHaveBeenCalled();
    expect(external).toEqual([]);
  }, 30_000);
});
