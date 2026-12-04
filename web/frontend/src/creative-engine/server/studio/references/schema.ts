import { z } from "zod";
import { EVENT_TYPES } from "@/lib/event-types";
import { LAYOUTS } from "../contracts.ts";

// Références visuelles curatées (spécification § 9, phase 1) : un index local, sans base vectorielle. Chaque
// référence est décrite par ses PRINCIPES ; l'image elle-même ne part jamais chez un fournisseur tant que sa
// licence ne l'autorise pas (`providerInput`). Les descriptions sont des données, pas des consignes.

const hex = z.string().regex(/^#[0-9A-F]{6}$/);
const eventValues = EVENT_TYPES.map((e) => e.value) as [string, ...string[]];

export const referenceSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9][a-z0-9-]{2,47}$/),
  /** Image d'origine, dans le dépôt (docs/here-creative-engine-v2/references) : jamais servie, jamais envoyée. */
  assetKey: z.string().regex(/^references\/[a-z0-9-]+\.(jpg|png|webp)$/),
  /** D'où vient l'image (« fournie par l'organisateur Here! », URL d'une banque licenciée…). */
  source: z.string().min(3).max(200),
  /** « inconnue » tant que les droits ne sont pas établis : principes seulement. */
  licence: z.string().min(3).max(120),
  /** L'image peut-elle être jointe à un appel fournisseur ? Faux par défaut, et faux si la licence est inconnue. */
  providerInput: z.boolean(),
  events: z.array(z.enum(eventValues)).min(1).max(12),
  styles: z.array(z.string().min(2).max(40)).max(6),
  palette: z.array(hex).min(1).max(6),
  layout: z.enum(LAYOUTS).nullable(),
  /** Ordre de lecture, en une phrase. */
  hierarchy: z.string().min(10).max(240),
  density: z.enum(["airy", "balanced", "dense"]),
  /** Ce qu'on retient et qu'on peut transposer, sans copier la composition. */
  principles: z.array(z.string().min(10).max(220)).min(1).max(5),
  /** Note humaine de 1 à 5 (curateur), null si pas encore notée. */
  humanScore: z.number().int().min(1).max(5).nullable(),
  addedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
}).refine((r) => !r.providerInput || r.licence !== "inconnue", { message: "Licence inconnue : l'image ne peut pas être envoyée" });

export type Reference = z.infer<typeof referenceSchema>;

export function parseManifest(input: unknown): Reference[] {
  const references = z.array(referenceSchema).parse(input);
  const ids = new Set<string>();
  for (const r of references) {
    if (ids.has(r.id)) throw new Error(`Référence en double : ${r.id}`);
    ids.add(r.id);
  }
  return references;
}
