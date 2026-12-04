import type { TextLayout } from "@/lib/card/layout";
import { createDocument, createImageElement, createShapeElement, createTextElement } from "../../../domain/document/factories.ts";
import type { CreativeDocument, ImageAsset } from "../../../domain/document/types.ts";
import type { Element, FontWeight, HexColor, TextElement, TextStyle } from "../../../domain/elements/types.ts";
import { createId } from "../../../domain/ids.ts";
import { fittedFontSize } from "../../../editor/actions.ts";
import { measuredTextHeight } from "../../../editor/textMeasure.ts";
import { STUB } from "@/lib/card/layout";
import { createGuestName, createGuestTable, createStubQr, GUEST_FONTS, STUB_QR_ASSET, type GuestSample } from "../../../host/guestFields.ts";
import { isGrounded, type CardFacts } from "../../../host/proposals/charter.ts";
import { dressLine } from "../../../host/proposals/compose.ts";
import { cardTitle, defaultTexts } from "../../../host/proposals/fallback.ts";
import { TREATMENTS, type Box, type DesignSpec, type Treatment } from "../contracts.ts";
import { backgroundLuminances, readableOn, type TextCheck } from "./contrast.ts";
import { faceFor, findFont, missingGlyphs } from "./fontRegistry.ts";
import { planLayout, roomSteps, type LayoutPlan } from "./layouts.ts";
import { renderPixels, type AssetBytes } from "./preview.ts";

// Compilateur du studio V2 : DesignSpec + faits de l'événement → CreativeDocument de l'éditeur (format natif,
// éditable). Tout est déterministe : les blocs de texte sont empilés dans la colonne de la famille, mesurés
// avec les vraies polices, réduits ensemble s'ils ne tiennent pas. Les faits viennent de Here!, jamais de la spec.
// Pas de voile systématique (contrairement à la V1) : le traitement sous les textes s'alourdit seulement si le
// contraste mesuré sur le rendu ne suffit pas (compileWithContrast).

export interface CompileInput {
  readonly facts: CardFacts;
  /** Invité d'exemple montré dans l'éditeur (données synthétiques). */
  readonly sample: GuestSample;
  /** Image de fond déjà générée (spec.assets[0]) ; null pour une carte sans image. */
  readonly background: ImageAsset | null;
}

export class CompileError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CompileError";
  }
}

/** Nom d'invité long, pour réserver la place : Satori réduit ensuite chaque nom réel à sa zone. */
export const LONG_GUEST_NAME = "Marie-Josée Kouassi-N'Guessan";

type Role = "eyebrow" | "title" | "date" | "venue" | "dress" | "guestLabel" | "guestName" | "guestTable" | "closing";

interface Block {
  readonly role: Role;
  readonly element: TextElement;
  /** Lignes permises (retours à la ligne automatiques compris). */
  readonly maxLines: number;
  /** Taille minimale avant d'abandonner. */
  readonly minSize: number;
  /** Espace après le bloc, avant l'échelle de densité. */
  readonly after: number;
  /** Autre découpe si le texte ne tient pas à la taille minimale (la date sur deux lignes, avant « à »). */
  readonly split?: string;
}

const NAMES: Record<Role, string> = {
  eyebrow: "Annonce",
  title: "Titre",
  date: "Date",
  venue: "Lieu",
  dress: "Tenue",
  guestLabel: "Invitation",
  guestName: "Nom de l'invité",
  guestTable: "Table · catégorie",
  closing: "Réponse",
};

/** Graisse disponible la plus proche de `wanted`, dans l'ordre de préférence donné. */
function weightOf(family: string, preferred: readonly FontWeight[]): FontWeight {
  const font = findFont(family);
  return preferred.find((w) => font?.weights.includes(w)) ?? font?.weights[0] ?? 400;
}

function styleOf(family: string, size: number, color: string, extra: Partial<TextStyle> = {}): Partial<TextStyle> {
  const script = findFont(family)?.kind === "script";
  return {
    fontFamily: family,
    fontWeight: weightOf(family, [400, 500]),
    fontSize: size,
    lineHeight: script ? 1.15 : 1.25,
    color: color as HexColor,
    ...extra,
    // Une calligraphie ne s'écrit ni en capitales ni espacée.
    ...(script ? { textTransform: "none" as const, letterSpacing: 0 } : {}),
  };
}

/** Formules de la spec, celles qui inventent un nom ou un nombre remplacées par celles des règles. */
export function groundedCopy(spec: DesignSpec, facts: CardFacts): { copy: DesignSpec["copy"]; replaced: string[] } {
  const fallback = defaultTexts(facts);
  const replaced: string[] = [];
  const keep = (key: keyof DesignSpec["copy"], value: string, rule: string) => {
    if (isGrounded(value, facts)) return value;
    replaced.push(key);
    return rule;
  };
  return {
    copy: {
      eyebrow: keep("eyebrow", spec.copy.eyebrow, fallback.kicker),
      guestLabel: keep("guestLabel", spec.copy.guestLabel, fallback.guestLabel),
      closing: keep("closing", spec.copy.closing, fallback.closing),
    },
    replaced,
  };
}

/**
 * Tailles minimales des textes secondaires, en pixels sur 1080 de large : la carte est lue sur un téléphone
 * (environ 390 points de large), où 22 px deviennent à peine 8 points. Banc du 04/12 (ADR-006 § 9) : les petits
 * textes de la V2 étaient trop petits. Une carte qui ne tient pas à ces tailles est refusée, pas rétrécie.
 */
export const MIN_READABLE = { eyebrow: 20, date: 26, venue: 22, dress: 22, guestLabel: 22, guestTable: 22, closing: 22 } as const;

function blocks(spec: DesignSpec, plan: LayoutPlan, input: CompileInput, copy: DesignSpec["copy"], scale: number): Block[] {
  const { facts } = input;
  const { palette, fonts } = spec;
  const col = plan.column;
  const s = (size: number) => Math.round(size * scale * 10) / 10;
  /** Taille réduite avec l'échelle, jamais sous le minimum lisible. */
  const at = (size: number, floor: number) => Math.max(floor, s(size));
  const align = plan.align;
  const text = (role: Role, content: string, style: Partial<TextStyle>, maxLines: number, minSize: number, after: number): Block | null =>
    content.trim()
      ? {
          role,
          maxLines,
          minSize,
          after,
          element: { ...createTextElement({ x: col.x, y: col.y, width: col.width, height: 10, content, style: { align, ...style } }), name: NAMES[role] },
        }
      : null;

  const titleFont = fonts.title;
  const accentItalic = findFont(fonts.accent)?.italicWeights.includes(400) ? "italic" : "normal";
  const list: (Block | null)[] = [
    text("eyebrow", copy.eyebrow, styleOf(fonts.text, at(24, MIN_READABLE.eyebrow), palette.accent, { fontWeight: weightOf(fonts.text, [500, 600, 400]), textTransform: "uppercase", letterSpacing: 0.22 }), 1, MIN_READABLE.eyebrow, 22),
    text(
      "title",
      balancedLines(cardTitle(facts)),
      styleOf(titleFont, s(plan.titleBase * spec.params.titleScale), palette.ink, { fontWeight: weightOf(titleFont, [600, 700, 500, 400]), lineHeight: findFont(titleFont)?.kind === "script" ? 1.1 : 1.05 }),
      3,
      30,
      40,
    ),
    // Date et lieu : une ligne par information, réduite plutôt que coupée (« 15 / h », « Assinie- / Mafia »).
    withSplit(text("date", facts.dateLine, styleOf(fonts.text, at(34, MIN_READABLE.date), palette.ink, { fontWeight: weightOf(fonts.text, [500, 600, 400]) }), 1, MIN_READABLE.date, 10), splitDate(facts.dateLine)),
    text("venue", facts.placeLines.join("\n"), styleOf(fonts.text, at(28, MIN_READABLE.venue), palette.muted), facts.placeLines.length, MIN_READABLE.venue, 16),
    text("dress", dressLine(facts.dressCode), styleOf(fonts.text, at(24, MIN_READABLE.dress), palette.accent, { fontWeight: weightOf(fonts.text, [500, 400]) }), 2, MIN_READABLE.dress, 16),
  ];
  const trimmed = list.filter((b): b is Block => b !== null);
  const last = trimmed.at(-1);
  if (last) trimmed[trimmed.length - 1] = { ...last, after: 44 };

  // Le nom et la table de l'invité sont dans le talon (stubElements), pas dans la colonne.
  return [
    ...trimmed,
    ...[text("closing", balancedLines(facts.rsvpLine ?? copy.closing, 2, 34), styleOf(fonts.accent, at(26, MIN_READABLE.closing), palette.muted, { fontStyle: accentItalic }), 2, MIN_READABLE.closing, 0)].filter((b): b is Block => b !== null),
  ];
}

const withSplit = (block: Block | null, split: string | null): Block | null => (block && split ? { ...block, split } : block);

/** « Vendredi 12 novembre 2027 à 20 h 30 » → la date, puis « à 20 h 30 » ; null sans heure. */
export function splitDate(line: string): string | null {
  const at = line.lastIndexOf(" à ");
  return at > 0 ? `${line.slice(0, at)}\n${line.slice(at + 1)}` : null;
}

/** Taille qui tient, et à défaut la découpe prévue du bloc, sur ses lignes. */
function fitBlock(block: Block): TextElement | null {
  const fitted = fitOnce(block);
  if (fitted || !block.split) return fitted;
  return fitOnce({ ...block, maxLines: block.split.split("\n").length, element: { ...block.element, content: block.split } });
}

/** Taille qui tient dans `maxLines` lignes à la largeur du bloc ; null si même la taille minimale déborde. */
function fitOnce(block: Block): TextElement | null {
  const { element } = block;
  const probe = element;
  const explicit = probe.content.split("\n").length;
  let size = element.style.fontSize;
  if (explicit === block.maxLines || block.maxLines === 1) size = Math.min(size, fittedFontSize(probe, block.minSize, size));
  for (;;) {
    const sized = { ...probe, style: { ...probe.style, fontSize: size } };
    const height = measuredTextHeight(sized);
    if (height <= block.maxLines * size * sized.style.lineHeight * 1.05 + 0.5) {
      const own = { ...element, style: { ...element.style, fontSize: size } };
      return { ...own, height: measuredTextHeight(own) };
    }
    if (size <= block.minSize) return null;
    size = Math.max(block.minSize, Math.floor(size * 0.94));
  }
}

/** Blocs mesurés et placés dans la colonne ; null s'ils ne tiennent pas à cette échelle. */
function stack(list: readonly Block[], plan: LayoutPlan, scale: number): TextElement[] | null {
  const fitted: { block: Block; element: TextElement }[] = [];
  for (const block of list) {
    const element = fitBlock(block);
    if (!element) return null;
    fitted.push({ block, element });
  }
  // Les espaces se resserrent avec les textes : sinon, aux tailles minimales, ils prennent toute la place.
  const gaps = fitted.map(({ block }, i) => (i === fitted.length - 1 ? 0 : block.after * plan.gap * scale));
  const total = fitted.reduce((sum, { element }, i) => sum + element.height + gaps[i]!, 0);
  const { column } = plan;
  if (total > column.height) return null;
  let y = plan.anchor === "top" ? column.y : plan.anchor === "bottom" ? column.y + column.height - total : column.y + (column.height - total) / 2;
  return fitted.map(({ element }, i) => {
    const placed = { ...element, y: Math.round(y * 100) / 100 };
    y += element.height + gaps[i]!;
    return placed;
  });
}

const SCALES = [1, 0.94, 0.88, 0.82, 0.76, 0.7, 0.64, 0.58];

/**
 * Titre réparti en lignes équilibrées, coupées aux espaces seulement : le moteur de texte couperait sinon un nom
 * composé avant son trait d'union (« Marie / -Christine »). Un titre déjà coupé (« Aïcha\n& Koffi ») est gardé.
 */
/** Mots qui ne terminent pas une ligne de titre : ils annoncent la suite. */
const WEAK_ENDINGS = new Set(["le", "la", "les", "l'", "de", "du", "des", "d'", "à", "au", "aux", "et", "&", "avec", "pour", "en", "un", "une", "sur", "chez", "par"]);

export function balancedLines(text: string, maxLines = 3, perLine = 16): string {
  if (text.includes("\n")) return text;
  const words = text.split(/\s+/).filter(Boolean);
  const wanted = Math.min(maxLines, words.length, Math.ceil(text.length / perLine));
  if (wanted <= 1) return text;
  // Coupures possibles en `wanted` lignes, ou une de moins : on garde la plus courte ligne la plus longue, en
  // écartant les lignes qui finissent sur un petit mot (« avec le », « de ») et, si possible, les mots courts isolés.
  let best: string[] = [text];
  let bestCost = Infinity;
  const split = (start: number, left: number, acc: string[]) => {
    if (left === 1) {
      const all = [...acc, words.slice(start).join(" ")];
      const dangling = all.slice(0, -1).filter((l) => WEAK_ENDINGS.has(l.split(" ").at(-1)!.toLocaleLowerCase("fr"))).length;
      const lonely = all.filter((l) => !l.includes(" ") && l.length <= 7).length;
      const cost = Math.max(...all.map((l) => l.length)) + dangling * 100 + lonely * 10;
      if (cost < bestCost) [best, bestCost] = [all, cost];
      return;
    }
    for (let end = start + 1; end <= words.length - left + 1; end++) split(end, left - 1, [...acc, words.slice(start, end).join(" ")]);
  };
  for (let lines = wanted; lines >= Math.max(2, wanted - 1); lines--) split(0, lines, []);
  return best.join("\n");
}

function treatmentElements(treatment: Treatment, plan: LayoutPlan, background: string, text: Box): Element[] {
  if (treatment === "none") return [];
  const bg = background.toUpperCase();
  // Le traitement suit les textes réellement posés, pas toute la colonne.
  const box: Box =
    treatment === "panel" || plan.fade === "flat"
      ? { x: Math.max(24, plan.column.x - 44), y: Math.max(24, text.y - 44), width: plan.column.width + 88, height: text.height + 88 }
      : plan.scrim;
  const clipped = { ...box, width: Math.min(box.width, 1080 - box.x - (treatment === "panel" || plan.fade === "flat" ? 24 : 0)) };
  if (treatment === "panel" || plan.fade === "flat") {
    const fill = `${bg}${treatment === "panel" ? "EB" : "B8"}` as HexColor;
    return [{ ...createShapeElement({ ...clipped, shape: "rect", fill, cornerRadius: 36 }), name: treatment === "panel" ? "Panneau" : "Voile léger" }];
  }
  // Fondu de l'image vers la couleur du fond, puis aplat sous la colonne : les textes ne sont jamais posés sur
  // la partie à moitié transparente du fondu.
  const solid = `${bg}F0` as HexColor;
  const clear = `${bg}00` as HexColor;
  const FADE = 220;
  const fadeShape = (y: number, from: HexColor, to: HexColor): Element => ({
    ...createShapeElement({ x: 0, y, width: 1080, height: FADE, shape: "rect", fill: null }),
    gradient: { from, to, angle: 90 },
    name: "Dégradé",
  });
  const flat = (y: number, height: number): Element => ({ ...createShapeElement({ x: 0, y, width: 1080, height, shape: "rect", fill: solid }), name: "Aplat" });
  if (plan.fade === "down") {
    const top = Math.max(0, text.y - 40);
    return [fadeShape(top - FADE, clear, solid), flat(top, 1350 - top)];
  }
  if (plan.fade === "band") {
    // Bande sur toute la largeur, fondue en haut et en bas : aucun bord visible sur les côtés (un voile aux coins
    // arrondis coupait l'image, essai réel du 04/12). L'image reste visible au-dessus et au-dessous des textes.
    const top = Math.max(0, text.y - 40);
    const bottom = Math.min(1350, text.y + text.height + 40);
    const band = `${bg}D9` as HexColor;
    return [
      fadeShape(top - FADE, clear, band),
      { ...createShapeElement({ x: 0, y: top, width: 1080, height: bottom - top, shape: "rect", fill: band }), name: "Bande" },
      fadeShape(bottom, band, clear),
    ];
  }
  const bottom = Math.min(1350, text.y + text.height + 40);
  return [flat(0, bottom), fadeShape(bottom, solid, clear)];
}

/**
 * Talon de billet en bas de la carte (style « billet à souche », choisi le 04/12) : billet dans la couleur des
 * textes, encoches et perforation dans celle du fond, nom et table de l'invité à gauche, souche à droite avec le QR
 * code cadré dans la couleur d'accent. Le décor fait partie du fond ; le nom, la table et le QR sont les champs que
 * Satori remplit pour chaque invité, avec la ligne « code · vérifiée par Here! » et le symbole Here!.
 */
function stubElements(spec: DesignSpec, input: CompileInput, qrAssetId: string): Element[] {
  const { palette, fonts } = spec;
  const paper = palette.ink as HexColor;
  const onPaper = palette.background as HexColor;
  const accent = palette.accent as HexColor;
  const { ticket, perforation: perf, qr } = STUB;
  const bottom = ticket.y + ticket.height;
  const named = <T extends Element>(element: T, name: string): T => ({ ...element, name });
  // Ligne verticale : segment horizontal tourné de 90° autour de son milieu.
  const length = ticket.height - 60;
  const perforation: Element = {
    ...createShapeElement({ x: perf - length / 2, y: ticket.y + ticket.height / 2, width: length, height: 0, shape: "line", stroke: { color: `${onPaper}66` as HexColor, width: 3, style: "dashed" } }),
    rotation: 90,
  };
  const notch = (y: number) => named(createShapeElement({ x: perf - 20, y: y - 20, width: 40, height: 40, shape: "ellipse", fill: onPaper }), "Talon · encoche");
  const label = createTextElement({
    x: STUB.text.x, y: ticket.y + 50, width: STUB.text.width, height: 26, content: "À présenter à l'accueil",
    style: { ...styleOf(fonts.text, 20, accent, { fontWeight: weightOf(fonts.text, [600, 500, 400]), textTransform: "uppercase", letterSpacing: 0.18 }), align: "left" },
  });
  const stubWidth = 1036 - perf;
  const scan = createTextElement({
    x: perf, y: ticket.y + 22, width: stubWidth, height: 24, content: "Scannez ici",
    style: { ...styleOf(fonts.text, 18, accent, { fontWeight: weightOf(fonts.text, [600, 500, 400]), textTransform: "uppercase", letterSpacing: 0.2 }), align: "center" },
  });
  // Champs invité : place réservée pour un nom long sur une ligne ; Satori réduit chaque nom réel à sa zone.
  const nameLayout = { x: STUB.text.x + STUB.text.width / 2, y: ticket.y + 128, width: STUB.text.width, color: onPaper, font: GUEST_FONTS[fonts.guest], bold: fonts.guest !== "Great Vibes", align: "left" as const };
  const probe = createGuestName({ name: LONG_GUEST_NAME, table: "" }, { ...nameLayout, size: 54 });
  const name = createGuestName(input.sample, { ...nameLayout, size: Math.min(54, fittedFontSize(probe, 30, 54)) });
  const table = createGuestTable(input.sample, { ...nameLayout, y: ticket.y + 186, size: 26, font: "sans", bold: false });
  return [
    named(createShapeElement({ x: ticket.x, y: ticket.y, width: ticket.width, height: ticket.height, shape: "rect", fill: paper, cornerRadius: 22 }), "Talon"),
    notch(ticket.y),
    notch(bottom),
    named(perforation, "Talon · perforation"),
    named(createShapeElement({ x: qr.x - 10, y: qr.y - 10, width: qr.size + 20, height: qr.size + 20, shape: "rect", fill: null, stroke: { color: accent, width: 6, style: "solid" }, cornerRadius: 18 }), "Talon · cadre du QR"),
    { ...label, name: "Talon · mention" },
    { ...scan, name: "Talon · consigne" },
    name,
    table,
    createStubQr(qrAssetId),
  ];
}

/** Document de la carte pour cette spec et ce traitement. Lève CompileError si les textes ne tiennent pas. */
export function compileDesign(spec: DesignSpec, input: CompileInput, treatment: Treatment = spec.treatment): CreativeDocument {
  const { copy } = groundedCopy(spec, input.facts);
  let texts: TextElement[] | null = null;
  // Textes réduits d'abord ; s'ils ne tiennent toujours pas, la famille leur cède de la place (bandeau plus bas).
  let plan = planLayout(spec, input.background !== null);
  for (let room = 0; room < roomSteps(spec.layout) && !texts; room++) {
    plan = planLayout(spec, input.background !== null, room);
    for (const scale of SCALES) {
      texts = stack(blocks(spec, plan, input, copy, scale), plan, scale);
      if (texts) break;
    }
  }
  if (!texts) throw new CompileError(`Les textes ne tiennent pas dans la colonne de « ${spec.layout} », même réduits`);
  for (const t of texts) {
    const { fontFamily, fontWeight, fontStyle, textTransform } = t.style;
    if (!faceFor(fontFamily, fontWeight, fontStyle)) throw new CompileError(`Police non disponible : ${fontFamily} ${fontWeight} ${fontStyle}`);
    // Jamais de caractère remplacé par une police de secours (« cœur » sans « œ ») : la spec doit changer de police.
    const shown = textTransform === "uppercase" ? t.content.toLocaleUpperCase("fr") : t.content;
    const missing = missingGlyphs(fontFamily, fontWeight, fontStyle, shown);
    if (missing.length > 0) throw new CompileError(`${fontFamily} ne sait pas écrire « ${missing.join(" ")} » (${t.name})`);
  }

  const top = Math.min(...texts.map((t) => t.y));
  const textBox: Box = { x: plan.column.x, y: top, width: plan.column.width, height: Math.max(...texts.map((t) => t.y + t.height)) - top };
  const base = createDocument({ preset: "social-4-5" });
  const imageId = createId();
  const qrId = createId();
  const image: Element[] =
    plan.image && input.background
      ? [{ ...createImageElement({ ...plan.image, assetId: imageId, fit: "cover" }), name: "Illustration" }]
      : [];
  return {
    ...base,
    meta: { ...base.meta, title: `Carte · ${input.facts.title}` },
    page: { ...base.page, background: { ...base.page.background, color: spec.palette.background as HexColor } },
    assets: { ...(input.background ? { [imageId]: input.background } : {}), [qrId]: STUB_QR_ASSET },
    elements: [...image, ...treatmentElements(treatment, plan, spec.palette.background, textBox), ...texts, ...stubElements(spec, input, qrId)],
  };
}

export interface CompileReport {
  readonly treatment: Treatment;
  readonly checks: readonly TextCheck[];
  readonly passed: boolean;
  /** Formules de la spec remplacées parce qu'elles inventaient un nom ou un nombre. */
  readonly replacedCopy: readonly string[];
}

/**
 * Carte compilée avec un contraste vérifié sur le rendu : couleurs de la palette d'abord, puis traitement plus
 * lourd (dégradé, puis panneau) seulement si une couleur ne suffit pas. Renvoie la meilleure version et son rapport.
 */
export async function compileWithContrast(
  spec: DesignSpec,
  input: CompileInput,
  bytesOf: AssetBytes,
): Promise<{ document: CreativeDocument; report: CompileReport }> {
  const { replaced } = groundedCopy(spec, input.facts);
  const { ink, muted, accent, background } = spec.palette;
  const candidates = [ink, accent, muted, background, "#FFFFFF", "#111111"] as HexColor[];
  let best: { document: CreativeDocument; report: CompileReport } | null = null;
  for (const treatment of TREATMENTS.slice(TREATMENTS.indexOf(spec.treatment))) {
    const draft = compileDesign(spec, input, treatment);
    const pixels = await renderPixels({ ...draft, elements: draft.elements.filter((e) => e.type !== "text") }, bytesOf);
    const checks: TextCheck[] = [];
    const elements = draft.elements.map((element) => {
      if (element.type !== "text") return element;
      const check = readableOn(element, backgroundLuminances(pixels, element), candidates);
      checks.push(check);
      return { ...element, style: { ...element.style, color: check.color } };
    });
    const result = {
      document: { ...draft, elements },
      report: { treatment, checks, passed: checks.every((c) => c.passed), replacedCopy: replaced },
    };
    if (result.report.passed) return result;
    const failures = (r: CompileReport) => r.checks.filter((c) => !c.passed).length;
    if (!best || failures(result.report) < failures(best.report)) best = result;
  }
  return best!;
}
