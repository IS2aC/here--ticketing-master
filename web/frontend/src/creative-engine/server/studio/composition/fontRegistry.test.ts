import { readFileSync } from "node:fs";
import { parse } from "opentype.js";
import { describe, expect, it } from "vitest";
import { faceFor, fontRegistry } from "./fontRegistry.ts";

// Registre des polices du studio V2 : chaque graisse proposée au LLM a un vrai fichier, et chaque fichier sait
// écrire le français (accents, ligatures, apostrophe typographique, guillemets).

const FRENCH = "àâäçéèêëîïôöùûüÿœæÀÂÇÉÈÊËÎÏÔŒÙÛÜ’«»";

describe("registre des polices", () => {
  const fonts = fontRegistry();

  it("reprend toutes les familles de l'éditeur, et marque les trois polices de Satori", () => {
    expect(fonts).toHaveLength(20);
    expect(fonts.filter((f) => f.guest).map((f) => f.id).sort()).toEqual(["Great Vibes", "Playfair Display", "Poppins"]);
  });

  it.each(fontRegistry().map((f) => [f.id, f] as const))("%s : un fichier par graisse proposée, et le français complet", (_, font) => {
    for (const weight of font.weights) expect(faceFor(font.id, weight, "normal"), `${weight}`).toBeDefined();
    for (const weight of font.italicWeights) expect(faceFor(font.id, weight, "italic"), `${weight} italique`).toBeDefined();
    for (const face of font.faces) {
      const parsed = parse(readFileSync(face.file).buffer as ArrayBuffer);
      const missing = [...FRENCH].filter((c) => parsed.charToGlyphIndex(c) === 0);
      // Les capitales romaines (Cinzel) et les titrages n'ont pas toujours les minuscules accentuées : on exige au
      // moins les capitales et l'apostrophe.
      const required = font.id === "Cinzel" ? [...FRENCH].filter((c) => c === c.toUpperCase()) : [...FRENCH];
      // Italiana n'a pas « œ » : le compilateur refuse alors la police pour ce texte (test du compilateur).
      const known = font.id === "Italiana" ? ["œ"] : [];
      expect(missing.filter((c) => required.includes(c)), face.file).toEqual(known);
    }
  });

  it("ne simule aucune graisse absente", () => {
    expect(faceFor("Anton", 700, "normal")).toBeUndefined();
    expect(faceFor("Inconnue", 400, "normal")).toBeUndefined();
  });
});
