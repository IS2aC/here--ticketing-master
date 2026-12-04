import type { Reference } from "./schema.ts";
import { REFERENCES } from "./manifest.ts";

// Sélection des références pour un brief (spécification § 9) : filtres d'abord (type d'événement), puis la note
// humaine, et de la diversité (pas deux fois la même mise en page). 3 au plus : le contexte reste court.

export const MAX_REFERENCES = 3;

export function selectReferences(type: string, pool: readonly Reference[] = REFERENCES, max = MAX_REFERENCES): Reference[] {
  const candidates = pool
    .filter((r) => r.events.includes(type))
    .sort((a, b) => (b.humanScore ?? 0) - (a.humanScore ?? 0) || b.addedAt.localeCompare(a.addedAt) || a.id.localeCompare(b.id));
  const picked: Reference[] = [];
  const layouts = new Set<string | null>();
  for (const r of candidates) {
    if (picked.length < max && !layouts.has(r.layout)) {
      picked.push(r);
      layouts.add(r.layout);
    }
  }
  for (const r of candidates) if (picked.length < max && !picked.includes(r)) picked.push(r);
  return picked;
}

/** Texte pour un prompt : les principes seulement, jamais l'image ni sa source. */
export function referencesText(references: readonly Reference[]): string {
  return references
    .map((r) => `- ${r.id} (${r.palette.join(", ")} ; densité ${r.density}) : ${r.hierarchy}\n${r.principles.map((p) => `  · ${p}`).join("\n")}`)
    .join("\n");
}
