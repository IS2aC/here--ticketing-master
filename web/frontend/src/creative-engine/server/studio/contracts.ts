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
export const LAYOUTS = ["centered", "editorial", "split", "asymmetric", "full-bleed", "type-first", "framed", "numeral"] as const;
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

/** Critères de l'Art Critic et leur poids (spécification § 10). Le score pondéré est calculé par le code. */
export const CRITERIA = {
  direction: 0.2,
  composition: 0.2,
  typography: 0.2,
  originality: 0.1,
  palette: 0.1,
  premium: 0.1,
  brief: 0.1,
} as const;
export type Criterion = keyof typeof CRITERIA;

/** Seuil provisoire de qualité, sur 10 (à calibrer avec des designers et des organisateurs). */
export const QUALITY_THRESHOLD = 8;

/**
 * Corrections que le critique peut proposer : des changements de la DesignSpec, jamais de code ni de coordonnées.
 * `target` et `value` sont lus selon `op` puis la spec corrigée repasse la validation complète.
 *   set-font          target : title | text | accent | guest      value : une famille autorisée
 *   set-color         target : background | ink | muted | accent  value : #RRGGBB
 *   set-title-scale   value : 0.7 à 1.4
 *   set-density       value : airy | balanced | dense
 *   set-treatment     value : none | gradient | panel
 *   set-layout        value : une famille de mise en page
 *   set-image-side    value : left | right | top
 *   clear-copy        target : eyebrow | closing   (moins de texte décoratif)
 *   regenerate-image  value : ce que la nouvelle image doit corriger (une phrase)
 */
export const REPAIR_OPS = [
  "set-font",
  "set-color",
  "set-title-scale",
  "set-density",
  "set-treatment",
  "set-layout",
  "set-image-side",
  "clear-copy",
  "regenerate-image",
] as const;
export const REPAIR_TARGETS = ["title", "text", "accent", "guest", "background", "ink", "muted", "eyebrow", "closing"] as const;

export const repairOpSchema = z.strictObject({
  op: z.enum(REPAIR_OPS),
  target: z.enum(REPAIR_TARGETS).nullable(),
  value: z.string().trim().max(200).nullable(),
});
export type RepairOp = z.infer<typeof repairOpSchema>;

const score = z.number().min(0).max(10);

export const critiqueSchema = z.strictObject({
  scores: z.strictObject({
    direction: score,
    composition: score,
    typography: score,
    originality: score,
    palette: score,
    premium: score,
    brief: score,
  }),
  issues: z
    .array(
      z.strictObject({
        category: z.enum(["hierarchy", "composition", "typography", "palette", "image", "brief", "other"]),
        severity: z.enum(["minor", "major", "critical"]),
        /** Défaut observable, ou goût : seuls les défauts observables déclenchent une correction. */
        observable: z.boolean(),
        explanation: z.string().trim().min(5).max(300),
        repair: repairOpSchema.nullable(),
      }),
    )
    .max(8),
  confidence: z.number().min(0).max(1),
  summary: z.string().trim().max(400),
});
export type Critique = z.infer<typeof critiqueSchema>;
