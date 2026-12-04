import { z } from "zod";
import type { CardFacts } from "../../../host/proposals/charter.ts";
import { cleanIntent, MAX_INTENT_LENGTH, type CreativeBrief, type StudioMode } from "../policy.ts";

// Brief d'un job du studio, tel qu'il est stocké dans card_studio_jobs.brief : écrit par le serveur Next à la
// demande (faits de l'événement figés à ce moment), relu par le worker. Revalidé à la lecture : la base n'est
// pas une source de confiance pour la forme.

const line = z.string().trim().max(300);

const factsSchema = z.strictObject({
  type: z.string().trim().min(1).max(40),
  title: z.string().trim().min(1).max(200),
  dateLine: line,
  placeLines: z.array(line).max(2),
  dressCode: line.nullable(),
  theme: line.nullable(),
  colors: z.array(z.string().regex(/^#[0-9A-Fa-f]{6}$/)).max(8),
  rsvpLine: line.nullable(),
  description: z.string().trim().max(1500).nullable(),
  moment: z.enum(["matin", "après-midi", "soirée"]).nullable().optional(),
});

export const storedBriefSchema = z.strictObject({
  facts: factsSchema,
  intent: z.string().max(MAX_INTENT_LENGTH),
  portrait: z.boolean(),
});
export type StoredBrief = z.infer<typeof storedBriefSchema>;

/** Brief stocké pour une demande de l'organisateur (route Next). */
export function storedBrief(facts: CardFacts, intent: string, portrait: boolean): StoredBrief {
  return storedBriefSchema.parse({ facts: { ...facts, moment: facts.moment ?? null }, intent: cleanIntent(intent), portrait });
}

/** Brief du studio pour un job réclamé ; lève une ZodError si ce qui est stocké n'a pas la bonne forme. */
export function creativeBrief(eventId: string, mode: StudioMode, stored: unknown): CreativeBrief {
  const brief = storedBriefSchema.parse(stored);
  return { eventId, mode, facts: brief.facts, intent: cleanIntent(brief.intent), portrait: brief.portrait };
}
