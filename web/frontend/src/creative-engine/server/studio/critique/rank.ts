import { QUALITY_THRESHOLD, type DesignSpec } from "../contracts.ts";
import type { Review } from "../agents/artCritic.ts";
import type { TechnicalReport } from "./technical.ts";

// Choix des versions et classement (spécification § 10). Les contrôles techniques passent avant tout ; ensuite
// le score du critique. Une carte sans critique (critique en échec ou interdite) passe après les cartes notées.

export interface Scored {
  readonly spec: DesignSpec;
  readonly technical: TechnicalReport;
  readonly review: Review | null;
}

const score = (s: Scored) => s.review?.score ?? -1;

/** Meilleure version d'un concept : pas forcément la dernière. Null si aucune ne passe les contrôles. */
export function bestVersion<T extends Scored>(versions: readonly T[]): T | null {
  let best: T | null = null;
  for (const v of versions) if (v.technical.passed && (!best || score(v) > score(best))) best = v;
  return best;
}

/** Deux cartes quasi identiques : même famille, même fond, même titre, même traitement. */
const signature = (spec: DesignSpec) => [spec.layout, spec.palette.background, spec.fonts.title, spec.treatment].join("|");

/** Cartes valides classées, sans doublon ; `quality` : le meilleur score atteint-il le seuil ? */
export function rank<T extends Scored>(candidates: readonly T[]): { ranked: T[]; duplicates: T[]; quality: "ok" | "below-threshold" | "unreviewed" } {
  const sorted = candidates.filter((c) => c.technical.passed).sort((a, b) => score(b) - score(a));
  const seen = new Set<string>();
  const ranked: T[] = [];
  const duplicates: T[] = [];
  for (const c of sorted) {
    const key = signature(c.spec);
    (seen.has(key) ? duplicates : ranked).push(c);
    seen.add(key);
  }
  const top = ranked[0]?.review;
  const quality = !top ? "unreviewed" : top.score >= QUALITY_THRESHOLD ? "ok" : "below-threshold";
  return { ranked, duplicates, quality };
}
