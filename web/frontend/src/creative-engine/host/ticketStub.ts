import { STUB } from "@/lib/card/layout";
import { addAsset } from "../domain/commands/documentCommands.ts";
import { addElement, removeElement, updateElement } from "../domain/commands/elementCommands.ts";
import type { CommandResult } from "../domain/commands/result.ts";
import { createShapeElement, createTextElement } from "../domain/document/factories.ts";
import type { CreativeDocument } from "../domain/document/types.ts";
import { createId } from "../domain/ids.ts";
import { contrastRatio } from "../editor/colors.ts";
import type { Element, HexColor, TextStyle } from "../domain/elements/types.ts";
import { fittedFontSize } from "../editor/actions.ts";
import { createGuestName, createGuestTable, createStubQr, GUEST_FONTS, isStubQr, slotOf, STUB_QR_ASSET, type GuestSample } from "./guestFields.ts";

// Billet à souche en bas de la carte (ADR-007), commun au studio V2 et aux cartes IA V1 : billet dans une couleur,
// encoches et perforation dans celle du fond, nom et table de l'invité à gauche, souche à droite avec « Scannez ici »
// et le QR code cadré dans la couleur d'accent. Le décor fait partie du fond ; le nom, la table et le QR sont les
// champs que Satori remplit pour chaque invité, avec la ligne « code · vérifiée par Here! » et le symbole Here!.

/** Nom d'invité long, pour réserver la place : Satori réduit ensuite chaque nom réel à sa zone. */
export const LONG_GUEST_NAME = "Marie-Josée Kouassi-N'Guessan";

export interface TicketStubOptions {
  /** Couleur du billet. */
  readonly paper: HexColor;
  /** Textes du billet et perforation (la couleur du fond de la carte, en général). */
  readonly onPaper: HexColor;
  /** Encoches : ce qu'il y a autour du billet (par défaut, `onPaper`). */
  readonly ground?: HexColor;
  /** Cadre du QR code, mentions. */
  readonly accent: HexColor;
  /** Style des mentions « À présenter à l'accueil » et « Scannez ici » (police, graisse). */
  readonly mention?: Partial<TextStyle>;
  /** Police du nom de l'invité, parmi celles de Satori. */
  readonly guestFont?: keyof typeof GUEST_FONTS;
  readonly sample: GuestSample;
  /** Ressource du QR d'exemple du talon (STUB_QR_ASSET) dans le document. */
  readonly qrAssetId: string;
}

export function ticketStubElements(options: TicketStubOptions): Element[] {
  const { paper, onPaper, sample, qrAssetId } = options;
  // Accent trop proche du billet (billet bordeaux, accent bordeaux) : le cadre et les mentions prennent la couleur des textes.
  const accent = contrastRatio(options.accent, paper) >= 2 ? options.accent : onPaper;
  const guestFont = options.guestFont ?? "Playfair Display";
  const { ticket, perforation: perf, qr } = STUB;
  const bottom = ticket.y + ticket.height;
  const named = <T extends Element>(element: T, name: string): T => ({ ...element, name });
  // Ligne verticale : segment horizontal tourné de 90° autour de son milieu.
  const length = ticket.height - 60;
  const perforation: Element = {
    ...createShapeElement({ x: perf - length / 2, y: ticket.y + ticket.height / 2, width: length, height: 0, shape: "line", stroke: { color: `${onPaper}66` as HexColor, width: 3, style: "dashed" } }),
    rotation: 90,
  };
  const notch = (y: number) => named(createShapeElement({ x: perf - 20, y: y - 20, width: 40, height: 40, shape: "ellipse", fill: options.ground ?? onPaper }), "Talon · encoche");
  const mention = (content: string, x: number, y: number, width: number, size: number, align: "left" | "center") =>
    createTextElement({
      x, y, width, height: Math.round(size * 1.3), content,
      style: { fontFamily: "Poppins", fontWeight: 600, lineHeight: 1.25, ...options.mention, fontSize: size, color: accent, textTransform: "uppercase", letterSpacing: 0.18, align },
    });
  const nameLayout = { x: STUB.text.x + STUB.text.width / 2, y: ticket.y + 128, width: STUB.text.width, color: onPaper, font: GUEST_FONTS[guestFont], bold: guestFont !== "Great Vibes", align: "left" as const };
  const probe = createGuestName({ name: LONG_GUEST_NAME, table: "" }, { ...nameLayout, size: 54 });
  const name = createGuestName(sample, { ...nameLayout, size: Math.min(54, fittedFontSize(probe, 30, 54)) });
  const table = createGuestTable(sample, { ...nameLayout, y: ticket.y + 186, size: 26, font: "sans", bold: false });
  return [
    named(createShapeElement({ x: ticket.x, y: ticket.y, width: ticket.width, height: ticket.height, shape: "rect", fill: paper, cornerRadius: 22 }), "Talon"),
    notch(ticket.y),
    notch(bottom),
    named(perforation, "Talon · perforation"),
    named(createShapeElement({ x: qr.x - 10, y: qr.y - 10, width: qr.size + 20, height: qr.size + 20, shape: "rect", fill: null, stroke: { color: accent, width: 6, style: "solid" }, cornerRadius: 18 }), "Talon · cadre du QR"),
    named(mention("À présenter à l'accueil", STUB.text.x, ticket.y + 50, STUB.text.width, 20, "left"), "Talon · mention"),
    named(mention("Scannez ici", perf, ticket.y + 22, 1036 - perf, 18, "center"), "Talon · consigne"),
    name,
    table,
    createStubQr(qrAssetId),
  ];
}

/**
 * Commandes qui passent une carte de l'éditeur (« Mon propre modèle », modèle de la bibliothèque, ancienne carte)
 * au billet à souche : les anciens champs invité et le sceau sont retirés, le billet est posé en bas de la carte.
 * Billet noir sur un fond clair, ivoire sur un fond sombre ; tout reste modifiable. Rien si la carte a déjà son billet.
 */
export function ticketCommands(doc: CreativeDocument, sample: GuestSample): ((d: CreativeDocument) => CommandResult)[] {
  if (isStubQr(doc, slotOf(doc, "guest-qr"))) return [];
  const commands: ((d: CreativeDocument) => CommandResult)[] = [];
  for (const element of doc.elements) {
    if (!element.slot) continue;
    if (element.locked) commands.push((d) => updateElement(d, { id: element.id, patch: { locked: false } }));
    commands.push((d) => removeElement(d, { id: element.id }));
  }
  const qrAssetId = createId();
  commands.push((d) => addAsset(d, { id: qrAssetId, asset: STUB_QR_ASSET }));
  const ground = doc.page.background.color.slice(0, 7) as HexColor;
  const light = contrastRatio(ground, "#0B0B0B" as HexColor) >= contrastRatio(ground, "#FFFFFF" as HexColor);
  const elements = ticketStubElements({
    paper: (light ? "#0B0B0B" : "#F7F1E8") as HexColor,
    onPaper: (light ? "#FFFFFF" : "#0B0B0B") as HexColor,
    ground,
    accent: (light ? "#C9A24A" : "#A8823C") as HexColor,
    sample,
    qrAssetId,
  });
  for (const element of elements) commands.push((d) => addElement(d, { element }));
  return commands;
}
