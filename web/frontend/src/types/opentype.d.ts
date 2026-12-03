// opentype.js 2 ne fournit pas de types : seulement ce que la mesure des textes de carte et le registre des
// polices du studio V2 (couverture des caractères) utilisent.
declare module "opentype.js" {
  export type Glyph = { advanceWidth?: number; index: number };
  export type Font = {
    unitsPerEm: number;
    charToGlyph(char: string): Glyph;
    /** 0 : le caractère n'a pas de glyphe (.notdef). */
    charToGlyphIndex(char: string): number;
    getKerningValue(left: Glyph, right: Glyph): number;
  };
  export function parse(buffer: ArrayBuffer): Font;
}
