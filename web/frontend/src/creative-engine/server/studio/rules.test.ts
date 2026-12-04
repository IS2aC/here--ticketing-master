import { describe, expect, it } from "vitest";
import { SPECS } from "./__fixtures__/specs.ts";
import { wantsTypeOnly } from "./policy.ts";
import { sameColor, validateSpec } from "./validateSpec.ts";

// Règles de la phase 6b (ADR-006 § 10), tirées de la notation à l'aveugle du 04/12.

describe("image par défaut", () => {
  it("une carte sans image seulement quand l'organisateur la demande", () => {
    for (const yes of ["Juste du texte, très épuré", "Une carte typographique", "sans image, minimaliste", "Lettrage doré"]) expect(wantsTypeOnly(yes), yes).toBe(true);
    for (const no of ["Minimaliste, beaucoup de blanc", "Pagne kente et or", "", "Bordeaux et crème"]) expect(wantsTypeOnly(no), no).toBe(false);
  });

  it("un concept prévu avec image ne peut pas finir sans", () => {
    const spec = { ...SPECS["type-first"], conceptId: "x" };
    expect(validateSpec(spec, { hasImage: false }).ok).toBe(true);
    const refused = validateSpec(spec, { hasImage: true });
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.problems.join(" ")).toMatch(/prévoit une image/);
  });
});

describe("code couleur de l'organisateur", () => {
  it("même couleur, ou même teinte ajustée pour le contraste", () => {
    expect(sameColor("#C9A24B", "#C9A24A")).toBe(true);
    expect(sameColor("#8A6A22", "#C9A24A")).toBe(true); // or assombri
    expect(sameColor("#0B5E3A", "#0F5132")).toBe(true); // émeraude
    expect(sameColor("#7B2D26", "#C9A24A")).toBe(false); // bordeaux n'est pas de l'or
    expect(sameColor("#F4EEE4", "#0F5132")).toBe(false); // crème n'est pas de l'émeraude
    expect(sameColor("#1E1A14", "#0B0B0B")).toBe(true); // noir
  });

  it("une palette sans le vert émeraude demandé est refusée (dot moderne du banc)", () => {
    const spec = { ...SPECS.centered, conceptId: "x" };
    const refused = validateSpec(spec, { hasImage: true, colors: ["#0F5132", "#D4A24C"] });
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.problems.join(" ")).toMatch(/#0F5132/);
    const green = { ...spec, palette: { background: "#0F5132", ink: "#FFFFFF", muted: "#E6EFE9", accent: "#D4A24C" } };
    expect(validateSpec(green, { hasImage: true, colors: ["#0F5132", "#D4A24C"] }).ok).toBe(true);
  });
});
