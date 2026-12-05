// Offres et tarifs de Here! (prix de lancement, en FCFA). Source : docs/here-offres-tarifs.md.
// Utilisé par la section « Tarifs » de la landing (components/landing/pricing.tsx) : changer un prix ici le change partout.
// L'assistant de la bulle a les mêmes prix dans web/api/app/assistant/visiteur.md : modifier les deux ensemble.

export type Offre = {
  id: "gratuit" | "essentiel" | "premium" | "pro-starter" | "pro";
  nom: string;
  prix: number;
  periode: "" | "par événement" | "par mois";
  pour: string;
  /** Ce que l'offre apporte, en quelques lignes ; le détail est dans MATRICE. */
  points: string[];
  enAvant?: string;
};

export const GRATUIT: Offre = {
  id: "gratuit",
  nom: "Gratuit",
  prix: 0,
  periode: "",
  pour: "Pour découvrir Here!",
  points: [
    "Jusqu'à 25 invités",
    "Modèles de cartes simples",
    "Envoi sur WhatsApp et 1 relance",
    "Scan des QR codes le jour J",
  ],
};

export const OFFRES_PARTICULIERS: Offre[] = [
  {
    id: "essentiel",
    nom: "Essentiel",
    prix: 25_000,
    periode: "par événement",
    pour: "Anniversaires, baptêmes, petits événements",
    points: [
      "Jusqu'à 100 invités",
      "Cartes IA : 2 à 3 versions",
      "Envoi sur WhatsApp et 3 relances",
      "Support par message",
    ],
  },
  {
    id: "premium",
    nom: "Premium",
    prix: 50_000,
    periode: "par événement",
    pour: "Mariages, dots, grands événements",
    enAvant: "Pour les mariages",
    points: [
      "Jusqu'à 200 invités",
      "Cartes IA et relances illimitées",
      "Statistiques de présence",
      "Support prioritaire",
    ],
  },
];

export const OFFRES_PROS: Offre[] = [
  {
    id: "pro-starter",
    nom: "Pro Starter",
    prix: 40_000,
    periode: "par mois",
    pour: "Petits organisateurs",
    points: [
      "3 événements par mois",
      "Jusqu'à 300 invités par événement",
      "Tout Premium, sauf le support prioritaire",
      "Support par message",
    ],
  },
  {
    id: "pro",
    nom: "Pro",
    prix: 100_000,
    periode: "par mois",
    pour: "Wedding planners, organisateurs, agences",
    enAvant: "Pour les professionnels",
    points: [
      "Événements illimités, 500 invités et plus",
      "Un espace par client, votre marque sur les cartes",
      "Tout Premium",
      "Support dédié",
    ],
  },
];

/** Colonnes du tableau comparatif, dans l'ordre de MATRICE. */
export const TOUTES = [GRATUIT, ...OFFRES_PARTICULIERS, ...OFFRES_PROS];

/** Matrice des fonctionnalités : une valeur par offre, dans l'ordre Gratuit, Essentiel, Premium, Pro Starter, Pro. */
export const MATRICE: { ligne: string; valeurs: (string | boolean)[] }[] = [
  {
    ligne: "Événements",
    valeurs: ["1", "1", "1", "3 par mois", "Illimités"],
  },
  {
    ligne: "Invités par événement",
    valeurs: ["25", "100", "200", "300", "500+\u00a0*"],
  },
  {
    ligne: "Import Excel, lien ou saisie",
    valeurs: [true, true, true, true, true],
  },
  {
    ligne: "Cartes",
    valeurs: [
      "Modèles",
      "IA, 2-3 versions",
      "IA, illimitées",
      "IA, illimitées",
      "IA, illimitées",
    ],
  },
  {
    ligne: "Envoi WhatsApp automatique",
    valeurs: [true, true, true, true, true],
  },
  {
    ligne: "Relances par message",
    valeurs: ["1", "3", "Illimitées", "Illimitées", "Illimitées"],
  },
  {
    ligne: "Scan des QR codes",
    valeurs: [true, true, true, true, true],
  },
  {
    ligne: "Statistiques",
    valeurs: [false, false, true, true, true],
  },
  {
    ligne: "Support",
    valeurs: [false, "Par message", "Prioritaire", "Par message", "Dédié"],
  },
  {
    ligne: "Logo Here! sur la carte",
    valeurs: ["Oui", "Oui", "Oui", "Non", "Votre marque"],
  },
  {
    ligne: "Un espace par client",
    valeurs: [false, false, false, false, true],
  },
];

/** Option, avec n'importe quelle offre : l'équipe Here! appelle, lors d'une relance, les invités qui n'ont pas répondu. */
export const APPELS = {
  nom: "Relance par appel",
  prixParInvite: 100,
  detail:
    "sur une relance, l'équipe Here! appelle seulement les invités sans réponse.",
};

export function fcfa(n: number) {
  return `${new Intl.NumberFormat("fr-FR").format(n).replace(/ /g, " ")} FCFA`;
}

/** Offre d'un événement côté API (events.plan, app/plans.py). */
export type PlanId = "gratuit" | "essentiel" | "premium" | "pro_starter" | "pro";

/** L'offre de la landing qui correspond à une offre de l'API (même contenu, identifiant écrit autrement). */
export function offreDe(plan: PlanId): Offre {
  return TOUTES.find((o) => o.id === plan.replace("_", "-"))!;
}

/** Offres qui lèvent les limites d'un événement, de la plus proche à la plus large. */
export function upgradesFor(plan: PlanId): PlanId[] {
  if (plan === "gratuit") return ["essentiel", "premium"];
  if (plan === "essentiel") return ["premium"];
  return [];
}
