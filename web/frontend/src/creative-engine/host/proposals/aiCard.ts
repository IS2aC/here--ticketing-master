import { createDocument, createImageElement, createShapeElement, createTextElement } from "../../domain/document/factories.ts";
import type { CreativeDocument, ImageAsset } from "../../domain/document/types.ts";
import type { Element, HexColor, TextElement, TextStyle } from "../../domain/elements/types.ts";
import { createId } from "../../domain/ids.ts";
import { backgroundBehind, readableColor, targetContrast } from "../../editor/colors.ts";
import { CARD_SIZE, STUB_QR_ASSET, type GuestSample } from "../guestFields.ts";
import { ticketStubElements } from "../ticketStub.ts";
import type { CardFacts } from "./charter.ts";
import { dressLine, withContent } from "./compose.ts";
import { defaultTexts } from "./fallback.ts";

// Carte générée par l'IA (lots D2 et D3) : l'illustration couvre la page ; les textes de l'événement sont posés
// par le moteur sur un voile clair, là où le prompt demande une zone calme ; l'invité et son QR code sont dans le
// billet à souche en bas de la carte (ADR-007).
//   - « centre » : un voile au centre ;
//   - « photos » : les personnes des photos occupent la moitié haute ; les textes sur un voile en dessous.
//   - « portrait » (hommage) : le portrait du défunt, que l'IA n'a jamais reçu, posé tel quel en haut dans un
//     médaillon en arche, recadré et en noir et blanc ; les textes sur un voile en dessous, au-dessus du billet.
// L'IA ne dessine aucun texte : noms, date et lieu restent exacts et modifiables.

export type AiLayout = "centre" | "photos" | "portrait";

interface Box {
  readonly x: number;
  readonly width: number;
}

function text(box: Box, name: string, y: number, placeholder: string, style: Partial<TextStyle>): TextElement {
  const lines = placeholder.split("\n").length;
  const fontSize = style.fontSize ?? 30;
  const lineHeight = style.lineHeight ?? 1.25;
  return {
    ...createTextElement({
      x: box.x,
      y,
      width: box.width,
      height: Math.round(lines * fontSize * lineHeight * 100) / 100,
      content: placeholder,
      style: { fontFamily: "Poppins", fontWeight: 400, align: "center", lineHeight, ...style },
    }),
    name,
  };
}

const veil = (name: string, x: number, y: number, width: number, height: number): Element => ({
  ...createShapeElement({ x, y, width, height, shape: "rect", fill: "#FFFFFFE6" as HexColor, cornerRadius: 36 }),
  name,
});

/**
 * Carte complète autour de l'illustration générée, avec les faits de l'événement et l'invité d'exemple.
 * `portrait` : le portrait d'un hommage ; il impose la mise en page « portrait ».
 */
export function composeOnImage(
  illustration: ImageAsset,
  facts: CardFacts,
  sample: GuestSample,
  layout: AiLayout = "centre",
  portrait?: ImageAsset,
): CreativeDocument {
  if (portrait) layout = "portrait";
  const base = createDocument({ preset: "social-4-5" });
  const accent = (facts.colors[0] ?? "#8E6B2E") as HexColor;
  const ink = (facts.colors[1] ?? "#1F1F1F") as HexColor;
  const muted = "#4A4A4A" as HexColor;
  const texts = defaultTexts(facts);
  const imageId = createId();
  const qrId = createId();
  const portraitId = createId();
  const dress = dressLine(facts.dressCode);

  const filled = (element: TextElement, content: string) => (content.trim() ? withContent(element, content) : null);
  const kicker = { fontSize: 26, fontWeight: 500, color: accent, textTransform: "uppercase", letterSpacing: 0.25 } as const;
  const title = { fontFamily: "Playfair Display", fontWeight: 600, lineHeight: 1.1, color: ink } as const;
  const italic = { fontFamily: "Playfair Display", fontStyle: "italic" } as const;
  // Billet à souche : encre de l'événement, textes blancs, cadre du QR dans la couleur d'accent.
  const stub = ticketStubElements({ paper: ink, onPaper: "#FFFFFF" as HexColor, accent, sample, qrAssetId: qrId });
  const illustrationElement: Element = {
    ...createImageElement({ x: 0, y: 0, width: CARD_SIZE.width, height: CARD_SIZE.height, assetId: imageId, fit: "cover" }),
    name: "Illustration IA",
  };

  const parts: (Element | null)[] =
    layout === "portrait"
      ? (() => {
          const inner = { x: 160, width: 760 };
          const photo: Element = {
            ...createImageElement({ x: 420, y: 50, width: 240, height: 260, assetId: portraitId, fit: "cover" }),
            name: "Portrait",
            mask: { shape: "arch", feather: 0 },
            adjustments: { brightness: 0, contrast: 0, saturation: -1, blur: 0 },
          };
          return [
            illustrationElement,
            portrait ? photo : null,
            veil("Voile", 120, 340, 840, 470),
            filled(text(inner, "Annonce", 368, "x", kicker), texts.kicker),
            filled(text(inner, "Titre", 406, "x\nx", { ...title, fontSize: 64 }), texts.title),
            filled(text(inner, "Date", 562, "x", { fontSize: 30, fontWeight: 500, color: ink }), facts.dateLine),
            filled(text(inner, "Lieu", 606, "x\nx", { fontSize: 24, lineHeight: 1.4, color: muted }), facts.placeLines.join("\n")),
            filled(text(inner, "Tenue", 700, "x", { fontSize: 22, fontWeight: 500, color: accent }), dress),
            filled(text(inner, "Réponse", dress ? 744 : 700, "x", { ...italic, fontSize: 22, color: muted }), texts.closing),
            ...stub,
          ];
        })()
      : layout === "photos"
      ? (() => {
          const top = { x: 130, width: 820 };
          return [
            illustrationElement,
            veil("Voile", 90, 540, 900, 420),
            filled(text(top, "Annonce", 562, "x", { ...kicker, fontSize: 22 }), texts.kicker),
            filled(text(top, "Titre", 600, "x\nx", { ...title, fontSize: 64 }), texts.title),
            filled(text(top, "Date", 752, "x", { fontSize: 28, fontWeight: 500, color: ink }), facts.dateLine),
            filled(text(top, "Lieu", 796, "x\nx", { fontSize: 22, lineHeight: 1.35, color: muted }), facts.placeLines.join("\n")),
            filled(text(top, "Tenue", 870, "x", { fontSize: 22, fontWeight: 500, color: accent }), dress),
            filled(text(top, "Réponse", dress ? 908 : 870, "x", { ...italic, fontSize: 22, color: muted }), texts.closing),
            ...stub,
          ];
        })()
      : (() => {
          const inner = { x: 160, width: 760 };
          return [
            illustrationElement,
            veil("Voile", 120, 220, 840, 580),
            filled(text(inner, "Annonce", 268, "x", kicker), texts.kicker),
            filled(text(inner, "Titre", 318, "x\nx", { ...title, fontSize: 80 }), texts.title),
            filled(text(inner, "Date", 522, "x", { fontSize: 32, fontWeight: 500, color: ink }), facts.dateLine),
            filled(text(inner, "Lieu", 574, "x\nx", { fontSize: 26, lineHeight: 1.4, color: muted }), facts.placeLines.join("\n")),
            filled(text(inner, "Tenue", 680, "x", { fontSize: 24, fontWeight: 500, color: accent }), dress),
            filled(text(inner, "Réponse", dress ? 724 : 680, "x", { ...italic, fontSize: 24, color: muted }), texts.closing),
            ...stub,
          ];
        })();

  const doc: CreativeDocument = {
    ...base,
    meta: { ...base.meta, title: `Carte · ${facts.title}` },
    assets: { [imageId]: illustration, [qrId]: STUB_QR_ASSET, ...(portrait ? { [portraitId]: portrait } : {}) },
    elements: parts.filter((e): e is Element => e !== null),
  };
  // Textes lisibles sur le voile (couleurs du code couleur de l'événement, assombries si besoin).
  return {
    ...doc,
    elements: doc.elements.map((element) => {
      if (element.type !== "text") return element;
      const behind = backgroundBehind(doc, element) ?? doc.page.background.color;
      return { ...element, style: { ...element.style, color: readableColor(element.style.color, behind, targetContrast(element)) } };
    }),
  };
}
