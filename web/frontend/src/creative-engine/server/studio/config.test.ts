import { describe, expect, it } from "vitest";
import { readStudioConfig, studioEnabled } from "./config.ts";

describe("feature flag du studio V2", () => {
  it("est coupé par défaut, et quand la variable est vide", () => {
    expect(studioEnabled({})).toBe(false);
    expect(studioEnabled({ CARD_STUDIO_ENABLED: "  " })).toBe(false);
    expect(studioEnabled({ CARD_STUDIO_ENABLED: "false" })).toBe(false);
  });

  it("s'ouvre avec true ou 1", () => {
    expect(studioEnabled({ CARD_STUDIO_ENABLED: "true" })).toBe(true);
    expect(studioEnabled({ CARD_STUDIO_ENABLED: " TRUE " })).toBe(true);
    expect(studioEnabled({ CARD_STUDIO_ENABLED: "1" })).toBe(true);
  });

  it("reste coupé sur une valeur illisible, et le dit", () => {
    expect(readStudioConfig({ CARD_STUDIO_ENABLED: "oui" })).toEqual({
      status: "invalid",
      problems: ["CARD_STUDIO_ENABLED : true ou false (reçu « oui »)"],
    });
    expect(studioEnabled({ CARD_STUDIO_ENABLED: "oui" })).toBe(false);
  });
});
