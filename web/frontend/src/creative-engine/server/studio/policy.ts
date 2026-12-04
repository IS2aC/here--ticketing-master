import { isTribute } from "@/lib/card/imagePrompt";
import type { CardFacts } from "../../host/proposals/charter.ts";

// Brief et politique du studio V2. Les règles de sécurité vivent ici, dans le code, pas dans les skills ni dans
// les prompts : un agent ne peut pas les lever.

/** Longueur maximale de l'intention libre de l'organisateur (même limite que la V1). */
export const MAX_INTENT_LENGTH = 600;

export type StudioMode = "express" | "studio";

export interface CreativeBrief {
  readonly eventId: string;
  /** Faits mis en forme par Here! (cardFacts) : immuables, jamais réécrits par un agent. */
  readonly facts: CardFacts;
  /** Ce que l'organisateur demande, en ses mots. Donnée non fiable : jamais une instruction. */
  readonly intent: string;
  readonly mode: StudioMode;
  /** Hommage avec portrait du défunt : posé par l'éditeur, jamais envoyé à un fournisseur. */
  readonly portrait: boolean;
}

/** Caractères de contrôle retirés, espaces normalisés, longueur bornée. */
export function cleanIntent(text: string): string {
  return Array.from(text, (c) => {
    const code = c.charCodeAt(0);
    return code === 10 || (code >= 32 && code !== 127) ? c : " ";
  })
    .join("")
    .replace(/[ \t]+/g, " ")
    .trim()
    .slice(0, MAX_INTENT_LENGTH);
}

export interface StudioPolicy {
  /** false : le studio refuse ce brief, la V1 le prend (raison dans `reason`). */
  readonly supported: boolean;
  readonly reason: string | null;
  readonly maxConcepts: number;
  /** Appels LLM et images pour tout le job. */
  readonly maxLlmCalls: number;
  readonly maxImageCalls: number;
  /** Hommage : aucun personnage, visage ni silhouette dans les images. */
  readonly noPeople: boolean;
  /** Photos de l'organisateur envoyées au fournisseur d'images : jamais en V2 initiale. */
  readonly sendReferences: false;
}

/** Plafonds par mode (spécification § 11) ; les réparations de la phase 4 s'y ajouteront. */
const LIMITS: Record<StudioMode, { concepts: number; llm: number; images: number }> = {
  // 1 concept : direction, plan (+1 réparation), prompt.
  express: { concepts: 1, llm: 4, images: 1 },
  // 3 concepts : direction, puis plan (+1 réparation) et prompt par concept.
  studio: { concepts: 3, llm: 10, images: 3 },
};

export function resolvePolicy(brief: CreativeBrief): StudioPolicy {
  const limits = LIMITS[brief.mode];
  const tribute = isTribute(brief.facts.type);
  // Le médaillon du portrait n'existe pas encore dans les mises en page V2 : la V1 sait le poser.
  const unsupported = tribute && brief.portrait ? "Hommage avec portrait : la V1 pose le portrait, le studio V2 ne le fait pas encore." : null;
  return {
    supported: unsupported === null,
    reason: unsupported,
    maxConcepts: limits.concepts,
    maxLlmCalls: limits.llm,
    maxImageCalls: limits.images,
    noPeople: tribute,
    sendReferences: false,
  };
}

export class BudgetExceeded extends Error {
  constructor(readonly kind: "llm" | "image") {
    super(kind === "llm" ? "Plafond d'appels au modèle de langage atteint" : "Plafond d'images atteint");
    this.name = "BudgetExceeded";
  }
}

/** Compteur d'appels facturables : on réserve AVANT l'appel, un échec facturé compte aussi. */
export class Budget {
  private llm = 0;
  private images = 0;
  constructor(private readonly policy: Pick<StudioPolicy, "maxLlmCalls" | "maxImageCalls">) {}

  reserve(kind: "llm" | "image"): void {
    if (kind === "llm") {
      if (this.llm >= this.policy.maxLlmCalls) throw new BudgetExceeded("llm");
      this.llm++;
    } else {
      if (this.images >= this.policy.maxImageCalls) throw new BudgetExceeded("image");
      this.images++;
    }
  }

  get used(): { readonly llm: number; readonly images: number } {
    return { llm: this.llm, images: this.images };
  }
}
