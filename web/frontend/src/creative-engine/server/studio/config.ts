// Creative Engine V2 (studio de cartes) : configuration lue dans l'environnement du SERVEUR.
// Décisions : docs/here-creative-engine-v2/ADR-001.md.
//
//   CARD_STUDIO_ENABLED   true | false (défaut). Faux : aucune route du studio ne répond et l'éditeur garde la V1.
//
// Une variable vide vaut absente, comme pour IMAGE_* (server/imageGeneration/config.ts). Les budgets et les
// modèles s'ajouteront ici avec les phases suivantes.

export type StudioConfigResult =
  | { readonly status: "disabled" }
  | { readonly status: "enabled" }
  /** Valeur illisible : le studio reste coupé, l'erreur est donnée au démarrage. */
  | { readonly status: "invalid"; readonly problems: readonly string[] };

type Env = Readonly<Record<string, string | undefined>>;

export function readStudioConfig(env: Env): StudioConfigResult {
  const raw = env.CARD_STUDIO_ENABLED?.trim().toLowerCase() || "false";
  if (raw === "false" || raw === "0") return { status: "disabled" };
  if (raw === "true" || raw === "1") return { status: "enabled" };
  return { status: "invalid", problems: [`CARD_STUDIO_ENABLED : true ou false (reçu « ${raw} »)`] };
}

/** Le studio V2 est-il ouvert ? Faux dans le doute. */
export function studioEnabled(env: Env = process.env): boolean {
  return readStudioConfig(env).status === "enabled";
}
