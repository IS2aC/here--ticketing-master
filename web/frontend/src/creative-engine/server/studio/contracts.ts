import { z } from "zod";
import { FONT_CATALOG } from "../../editor/fontCatalog.ts";
import { GUEST_FONTS } from "../../host/guestFields.ts";

// Contrats du studio V2 (ADR-002) : ce que les agents ont le droit de décider, en JSON strict. Partagés par le
// serveur et l'interface : aucun import serveur ici.
//
// Les faits (titre, date, lieu, tenue, date limite, nom de l'invité) ne sont jamais écrits par un agent : la
// DesignSpec ne contient que des choix (mise en page, polices, couleurs, traitement, quelques formules
// vérifiées). Le code calcule les positions ; le LLM ne donne aucune coordonnée.

export const SPEC_VERSION = 2;

const hex = z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Couleur #RRGGBB");
const families = FONT_CATALOG.map((f) => f.family) as [string, ...string[]];
const guestFamilies = Object.keys(GUEST_FONTS) as [keyof typeof GUEST_FONTS, ...(keyof typeof GUEST_FONTS)[]];

/** Familles de mise en page réellement implémentées (composition/layouts.ts). Les autres viendront après validation visuelle. */
export const LAYOUTS = ["centered", "editorial", "split", "asymmetric", "full-bleed", "type-first"] as const;
export type LayoutId = (typeof LAYOUTS)[number];

/**
 * Traitement sous les textes, du plus léger au plus lourd. Le compilateur peut alourdir si le contraste mesuré
 * sur le rendu ne suffit pas ; un panneau opaque n'est qu'un dernier recours.
 */
export const TREATMENTS = ["none", "gradient", "panel"] as const;
export type Treatment = (typeof TREATMENTS)[number];

/** Longueurs maximales des formules (caractères). */
export const COPY_LIMITS = { eyebrow: 40, guestLabel: 36, closing: 90 } as const;
const line = (max: number) => z.string().trim().max(max);

export const designSpecSchema = z.strictObject({
  version: z.literal(SPEC_VERSION),
  conceptId: z.string().trim().min(1).max(64),
  layout: z.enum(LAYOUTS),
  params: z.strictObject({
    /** Côté de l'image (split : gauche ou droite ; editorial : haut). Ignoré par les autres familles. */
    imageSide: z.enum(["left", "right", "top"]),
    /** Taille du titre par rapport à la taille de base de la famille. */
    titleScale: z.number().min(0.7).max(1.4),
    /** Espacement vertical entre les blocs. */
    density: z.enum(["airy", "balanced", "dense"]),
  }),
  palette: z.strictObject({
    /** Fond de page, et couleur des dégradés et panneaux. */
    background: hex,
    /** Titre, date, nom de l'invité. */
    ink: hex,
    /** Lieu, table, formule de fin. */
    muted: hex,
    /** Surtitre, tenue, « Invitation personnelle pour ». */
    accent: hex,
  }),
  fonts: z.strictObject({
    title: z.enum(families),
    text: z.enum(families),
    /** Surtitre de l'invité et formule de fin. */
    accent: z.enum(families),
    /** Nom de l'invité : seulement les polices que Satori connaît. */
    guest: z.enum(guestFamilies),
  }),
  treatment: z.enum(TREATMENTS),
  /** Formules (chaîne vide : rien). Vérifiées par le code : aucun nom ni nombre absent des faits. */
  copy: z.strictObject({
    eyebrow: line(COPY_LIMITS.eyebrow),
    guestLabel: line(COPY_LIMITS.guestLabel),
    closing: line(COPY_LIMITS.closing),
  }),
  /** Images à générer : un fond au plus en phase 2. Les zones calmes sont calculées par le code. */
  assets: z
    .array(
      z.strictObject({
        id: z.string().regex(/^[a-z][a-z0-9-]{0,31}$/),
        role: z.enum(["background"]),
        description: z.string().trim().min(10).max(1000),
      }),
    )
    .max(1),
});
export type DesignSpec = z.infer<typeof designSpecSchema>;

/** Styles de direction artistique (skills art-direction/*) que l'Art Director peut choisir. */
export const STYLE_IDS = [
  "art-direction/quiet-luxury",
  "art-direction/fashion-editorial",
  "art-direction/african-contemporary",
  "art-direction/art-deco",
  "art-direction/cinematic-prestige",
  "art-direction/futuristic-chrome",
  "art-direction/botanical-fine-art",
  "art-direction/royal-opulence",
] as const;

/** Concept de l'Art Director : une idée visuelle dominante, pas encore une mise en page détaillée. */
export const conceptSchema = z.strictObject({
  id: z.string().regex(/^[a-z][a-z0-9-]{1,31}$/),
  name: z.string().trim().min(2).max(60),
  rationale: z.string().trim().min(10).max(500),
  styleIds: z.array(z.enum(STYLE_IDS)).min(1).max(2),
  layout: z.enum(LAYOUTS),
  palette: z.array(hex).min(2).max(5),
  visualMotif: z.string().trim().min(5).max(300),
  mood: z.array(z.string().trim().min(2).max(30)).max(5),
});
export type Concept = z.infer<typeof conceptSchema>;

export const directionSchema = z.strictObject({ concepts: z.array(conceptSchema).min(1).max(3) });

/** Prompt Architect : la description de l'image, sans texte ni consigne de mise en page (le code les ajoute). */
export const assetPromptSchema = z.strictObject({ prompt: z.string().trim().min(40).max(1500) });

/** Rectangle en px de la carte (1080 × 1350). */
export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}
