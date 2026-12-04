import type { Critique, Criterion } from "../contracts.ts";
import type { Rescored } from "./recritic.ts";
import type { BenchRow, Variant } from "./run.ts";

// Dépouillement du banc d'essai (spécification § 13) : préférence humaine V2, rejet technique, latence, coût
// par carte acceptée, et calibration du seuil du critique sur la réponse « l'enverriez-vous telle quelle ? ».
// Fonctions pures : les fichiers sont lus par le test opt-in.

type Score = 1 | 2 | 3 | 4 | 5;
export interface CardNotes {
  readonly prestige?: Score;
  readonly lisibilite?: Score;
  readonly originalite?: Score;
  readonly envoyable?: "oui" | "non";
}
export type Notes = Record<string, { readonly preference?: "a" | "b" | "egal"; readonly a?: CardNotes; readonly b?: CardNotes }>;
export type Key = Record<string, { readonly a: Variant; readonly b: Variant }>;

export interface VariantStats {
  readonly briefs: number;
  readonly produced: number;
  readonly technicalFailures: number;
  /** Briefs sans carte acceptable (pas produite, ou contrôle technique raté), sur le total. */
  readonly rejectionRate: number;
  readonly p50: number | null;
  readonly p95: number | null;
  readonly usage: { readonly llm: number; readonly images: number };
  /** Consommation totale divisée par le nombre de cartes acceptées. */
  readonly perAccepted: { readonly llm: number; readonly images: number } | null;
  readonly meanCriticScore: number | null;
  readonly meanHuman: number | null;
  /** Part des cartes notées jugées « envoyables telles quelles ». */
  readonly sendableRate: number | null;
}

export interface CalibrationPoint {
  readonly id: string;
  readonly variant: Variant;
  readonly score: number;
  readonly human: number | null;
  readonly sendable: boolean | null;
}

export interface Report {
  readonly compared: number;
  readonly v2Wins: number;
  readonly v1Wins: number;
  readonly ties: number;
  /** Victoires V2 sur les comparaisons tranchées ; null sans comparaison. */
  readonly preferenceV2: number | null;
  readonly stats: Record<Variant, VariantStats>;
  readonly points: readonly CalibrationPoint[];
  /** Corrélation de rang (Spearman) entre la note du critique et la moyenne humaine. */
  readonly correlation: number | null;
  /** Seuil qui sépare le mieux « envoyable » et « pas envoyable » (exactitude équilibrée). */
  readonly threshold: { readonly value: number; readonly balancedAccuracy: number; readonly sendable: number; readonly notSendable: number } | null;
}

const round = (n: number, digits = 2) => Math.round(n * 10 ** digits) / 10 ** digits;
const mean = (values: readonly number[]) => (values.length === 0 ? null : round(values.reduce((a, b) => a + b, 0) / values.length));

export function percentile(values: readonly number[], p: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1))]!;
}

function humanMean(notes: CardNotes | undefined): number | null {
  if (!notes) return null;
  const values = [notes.prestige, notes.lisibilite, notes.originalite].filter((v): v is Score => typeof v === "number");
  return values.length === 3 ? mean(values) : null;
}

function ranks(values: readonly number[]): number[] {
  const order = values.map((v, i) => [v, i] as const).sort((a, b) => a[0] - b[0]);
  const result = new Array<number>(values.length);
  for (let i = 0; i < order.length; ) {
    let j = i;
    while (j + 1 < order.length && order[j + 1]![0] === order[i]![0]) j++;
    for (let k = i; k <= j; k++) result[order[k]![1]] = (i + j) / 2 + 1;
    i = j + 1;
  }
  return result;
}

export function spearman(xs: readonly number[], ys: readonly number[]): number | null {
  if (xs.length < 3 || xs.length !== ys.length) return null;
  const [rx, ry] = [ranks(xs), ranks(ys)];
  const [mx, my] = [rx.reduce((a, b) => a + b, 0) / rx.length, ry.reduce((a, b) => a + b, 0) / ry.length];
  let cov = 0, vx = 0, vy = 0;
  for (let i = 0; i < rx.length; i++) {
    cov += (rx[i]! - mx) * (ry[i]! - my);
    vx += (rx[i]! - mx) ** 2;
    vy += (ry[i]! - my) ** 2;
  }
  return vx === 0 || vy === 0 ? null : round(cov / Math.sqrt(vx * vy));
}

/** Seuil t : une carte est « assez bonne » si score ≥ t. Le meilleur t (exactitude équilibrée), le plus bas à égalité. */
export function bestThreshold(points: readonly { score: number; sendable: boolean }[]): Report["threshold"] {
  const positives = points.filter((p) => p.sendable).length;
  const negatives = points.length - positives;
  if (positives === 0 || negatives === 0) return null;
  let best: NonNullable<Report["threshold"]> | null = null;
  for (let t = 50; t <= 100; t++) {
    const value = t / 10;
    const tp = points.filter((p) => p.sendable && p.score >= value).length;
    const tn = points.filter((p) => !p.sendable && p.score < value).length;
    const balancedAccuracy = round((tp / positives + tn / negatives) / 2);
    if (!best || balancedAccuracy > best.balancedAccuracy) best = { value, balancedAccuracy, sendable: positives, notSendable: negatives };
  }
  return best;
}

export function calibrate(rows: readonly BenchRow[], key: Key, notes: Notes): Report {
  let v2Wins = 0, v1Wins = 0, ties = 0;
  const points: CalibrationPoint[] = [];
  for (const row of rows) {
    const side = key[row.id];
    const note = notes[row.id];
    if (side && note?.preference) {
      if (note.preference === "egal") ties++;
      else if (side[note.preference] === "v2") v2Wins++;
      else v1Wins++;
    }
    for (const variant of ["v1", "v2"] as const) {
      const card = row[variant];
      if (card.score === null) continue;
      const letter = side ? (side.a === variant ? "a" : "b") : null;
      const cardNotes = letter ? note?.[letter] : undefined;
      points.push({ id: row.id, variant, score: card.score, human: humanMean(cardNotes), sendable: cardNotes?.envoyable ? cardNotes.envoyable === "oui" : null });
    }
  }

  const stats = (variant: Variant): VariantStats => {
    const cards = rows.map((r) => r[variant]);
    const produced = cards.filter((c) => c.file !== null);
    const accepted = produced.filter((c) => c.technical?.length === 0);
    const usage = cards.reduce((u, c) => ({ llm: u.llm + c.usage.llm, images: u.images + c.usage.images }), { llm: 0, images: 0 });
    const own = points.filter((p) => p.variant === variant);
    const judged = own.filter((p) => p.sendable !== null);
    return {
      briefs: cards.length,
      produced: produced.length,
      technicalFailures: produced.length - accepted.length,
      rejectionRate: cards.length === 0 ? 0 : round(1 - accepted.length / cards.length),
      p50: percentile(produced.map((c) => c.seconds), 50),
      p95: percentile(produced.map((c) => c.seconds), 95),
      usage,
      perAccepted: accepted.length === 0 ? null : { llm: round(usage.llm / accepted.length), images: round(usage.images / accepted.length) },
      meanCriticScore: mean(own.map((p) => p.score)),
      meanHuman: mean(own.flatMap((p) => (p.human === null ? [] : [p.human]))),
      sendableRate: judged.length === 0 ? null : round(judged.filter((p) => p.sendable).length / judged.length),
    };
  };

  const rated = points.filter((p) => p.human !== null);
  const decided = v2Wins + v1Wins;
  return {
    compared: decided + ties,
    v2Wins,
    v1Wins,
    ties,
    preferenceV2: decided === 0 ? null : round(v2Wins / decided),
    stats: { v1: stats("v1"), v2: stats("v2") },
    points,
    correlation: spearman(rated.map((p) => p.score), rated.map((p) => p.human!)),
    threshold: bestThreshold(points.flatMap((p) => (p.sendable === null ? [] : [{ score: p.score, sendable: p.sendable }]))),
  };
}

const pct = (n: number | null) => (n === null ? "—" : `${Math.round(n * 100)} %`);
const val = (n: number | null | undefined, unit = "") => (n === null || n === undefined ? "—" : `${n}${unit}`);

export function reportMarkdown(report: Report, currentThreshold: number): string {
  const row = (label: string, f: (s: VariantStats) => string) => `| ${label} | ${f(report.stats.v1)} | ${f(report.stats.v2)} |`;
  const t = report.threshold;
  return `# Banc d'essai V1 / V2 : résultats

## Préférence humaine (à l'aveugle)

- Comparaisons : ${report.compared} (V2 ${report.v2Wins}, V1 ${report.v1Wins}, égalité ${report.ties})
- Préférence V2 sur les comparaisons tranchées : **${pct(report.preferenceV2)}** (objectif provisoire : 70 %)

## Par version

| | V1 | V2 |
|---|---|---|
${row("Cartes produites", (s) => `${s.produced} / ${s.briefs}`)}
${row("Contrôle technique raté", (s) => String(s.technicalFailures))}
${row("Taux de rejet", (s) => pct(s.rejectionRate))}
${row("Latence p50 / p95", (s) => `${val(s.p50, " s")} / ${val(s.p95, " s")}`)}
${row("Appels LLM / images (total)", (s) => `${s.usage.llm} / ${s.usage.images}`)}
${row("Par carte acceptée", (s) => (s.perAccepted ? `${s.perAccepted.llm} / ${s.perAccepted.images}` : "—"))}
${row("Note moyenne du critique", (s) => val(s.meanCriticScore))}
${row("Note humaine moyenne (1-5)", (s) => val(s.meanHuman))}
${row("Jugées envoyables", (s) => pct(s.sendableRate))}

## Calibration du critique

- Corrélation de rang critique / humain (Spearman) : ${val(report.correlation)}
- Seuil actuel : ${currentThreshold}
- ${t ? `Seuil qui sépare le mieux « envoyable » et « pas envoyable » : **${t.value}** (exactitude équilibrée ${pct(t.balancedAccuracy)}, sur ${t.sendable} envoyables et ${t.notSendable} non)` : "Pas assez de réponses « envoyable » et « pas envoyable » pour proposer un seuil."}

Échantillon petit : un repère pour régler le seuil, pas une preuve statistique.
`;
}

export type Weights = Readonly<Record<Criterion, number>>;

export interface Agreement {
  readonly cards: number;
  /** Corrélation de rang avec la moyenne humaine, par pondération essayée. */
  readonly byWeights: Record<string, { readonly correlation: number | null; readonly threshold: Report["threshold"] }>;
  /** Corrélation de chaque critère seul avec la moyenne humaine. */
  readonly byCriterion: Record<string, number | null>;
}

const weighted = (scores: Critique["scores"], weights: Weights) =>
  Math.round((Object.keys(weights) as Criterion[]).reduce((sum, k) => sum + scores[k] * weights[k], 0) * 10) / 10;

/** Accord d'un critique réévalué avec les notes humaines, pour plusieurs pondérations. */
export function agreement(rescored: readonly Rescored[], key: Key, notes: Notes, weightSets: Record<string, Weights>): Agreement {
  const points = rescored.flatMap((r) => {
    const side = key[r.id];
    if (!r.scores || !side) return [];
    const cardNotes = notes[r.id]?.[side.a === r.variant ? "a" : "b"];
    const human = humanMean(cardNotes);
    return human === null ? [] : [{ scores: r.scores, human, sendable: cardNotes?.envoyable ? cardNotes.envoyable === "oui" : null }];
  });
  const humans = points.map((p) => p.human);
  const byWeights = Object.fromEntries(
    Object.entries(weightSets).map(([name, weights]) => {
      const scores = points.map((p) => weighted(p.scores, weights));
      const labelled = points.flatMap((p, i) => (p.sendable === null ? [] : [{ score: scores[i]!, sendable: p.sendable }]));
      return [name, { correlation: spearman(scores, humans), threshold: bestThreshold(labelled) }];
    }),
  );
  const criteria = points[0] ? (Object.keys(points[0].scores) as Criterion[]) : [];
  const byCriterion = Object.fromEntries(criteria.map((c) => [c, spearman(points.map((p) => p.scores[c]), humans)]));
  return { cards: points.length, byWeights, byCriterion };
}
