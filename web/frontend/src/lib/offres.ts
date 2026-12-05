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
    "Jusqu'à 50 invités",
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
      "Jusqu'à 200 invités",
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
      "Jusqu'à 500 invités",
      "Cartes IA et relances illimitées",
      "Statistiques de présence",
      "Support prioritaire, -15 % sur les options",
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
      "-15 % sur les options",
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
      "Événements illimités, 1 000 invités chacun",
      "Plusieurs clients, votre marque sur les cartes",
      "Tout Premium, support dédié",
      "-20 % sur les options",
    ],
  },
];

/** Colonnes du tableau comparatif, dans l'ordre de MATRICE. */
export const TOUTES = [GRATUIT, ...OFFRES_PARTICULIERS, ...OFFRES_PROS];

/** Matrice des fonctionnalités : une valeur par offre, dans l'ordre Gratuit, Essentiel, Premium, Pro Starter, Pro. */
export const MATRICE: { ligne: string; valeurs: (string | boolean)[] }[] = [
  {
    ligne: "Événements",
    valeurs: ["1", "1 par achat", "1 par achat", "3 par mois", "Illimités"],
  },
  {
    ligne: "Invités par événement",
    valeurs: ["50", "200", "500", "300", "1 000 (au-delà : sur devis)"],
  },
  {
    ligne: "Liste par Excel, lien d'inscription ou à la main",
    valeurs: [true, true, true, true, true],
  },
  {
    ligne: "Cartes",
    valeurs: [
      "Modèles simples",
      "IA, 2 à 3 versions",
      "IA, illimitées",
      "IA, illimitées",
      "IA, illimitées",
    ],
  },
  {
    ligne: "Envoi automatique sur WhatsApp",
    valeurs: [true, true, true, true, true],
  },
  {
    ligne: "Relances par message",
    valeurs: ["1", "3", "Illimitées", "Illimitées", "Illimitées"],
  },
  {
    ligne: "Scan des QR codes le jour J",
    valeurs: [true, true, true, true, true],
  },
  {
    ligne: "Statistiques de présence",
    valeurs: [false, false, true, true, true],
  },
  {
    ligne: "Support",
    valeurs: [false, "Par message", "Prioritaire", "Par message", "Dédié"],
  },
  {
    ligne: "Logo Here! sur les cartes",
    valeurs: ["Oui", "Non", "Non", "Non", "Votre marque"],
  },
  { ligne: "Plusieurs clients", valeurs: [false, false, false, false, true] },
  {
    ligne: "Réduction sur les options",
    valeurs: [false, false, "-15 %", "-15 %", "-20 %"],
  },
];

export const OPTIONS: { nom: string; prix: string; detail: string }[] = [
  {
    nom: "Relances par appel",
    prix: "300 FCFA par invité appelé",
    detail:
      "L'équipe Here! appelle vos invités pour confirmer leur présence réelle, jusqu'à 2 tentatives par invité. Chaque résultat (confirmé, décliné, injoignable) arrive dans votre tableau de bord.",
  },
  {
    nom: "Pack appels 100 invités",
    prix: "25 000 FCFA",
    detail: "Soit 250 FCFA par invité, pour faire appeler toute votre liste.",
  },
  {
    nom: "Agents sur place",
    prix: "25 000 FCFA par agent",
    detail:
      "Le jour J, jusqu'à 6 h de présence : accueil, sécurité, scan des QR codes. Comptez environ 1 agent pour 150 à 200 invités.",
  },
  {
    nom: "Heure supplémentaire d'agent",
    prix: "5 000 FCFA par heure et par agent",
    detail: "Au-delà des 6 h du forfait.",
  },
];

export function fcfa(n: number) {
  return `${new Intl.NumberFormat("fr-FR").format(n).replace(/ /g, " ")} FCFA`;
}
