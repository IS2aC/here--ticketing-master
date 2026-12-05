// Offres et tarifs de Here! (prix de lancement, en FCFA). Source : docs/here-offres-tarifs.md.
// Utilisé par la page /tarifs et le bloc « Tarifs » de la landing : changer un prix ici le change partout.

export type Offre = {
  id: "gratuit" | "essentiel" | "premium" | "pro-starter" | "pro";
  nom: string;
  prix: number;
  periode: "" | "par événement" | "par mois";
  pour: string;
  points: string[];
  enAvant?: string;
};

export const OFFRES_PARTICULIERS: Offre[] = [
  {
    id: "gratuit",
    nom: "Gratuit",
    prix: 0,
    periode: "",
    pour: "Pour découvrir Here!",
    points: [
      "1 événement",
      "Jusqu'à 50 invités",
      "Modèles de cartes simples",
      "Envoi automatique des invitations",
      "1 relance par message",
      "Scan des QR codes le jour J",
      "Logo Here! sur les cartes",
    ],
  },
  {
    id: "essentiel",
    nom: "Essentiel",
    prix: 25_000,
    periode: "par événement",
    pour: "Anniversaires, baptêmes, petits événements",
    points: [
      "1 événement",
      "Jusqu'à 200 invités",
      "Cartes IA : 2 à 3 versions",
      "Envoi automatique des invitations",
      "3 relances par message",
      "Scan des QR codes le jour J",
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
      "1 événement",
      "Jusqu'à 500 invités",
      "Cartes IA en versions illimitées",
      "Envoi automatique des invitations",
      "Relances par message illimitées",
      "Scan des QR codes le jour J",
      "Statistiques de présence",
      "Support prioritaire",
      "-15 % sur les options",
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
      "Événements illimités",
      "Jusqu'à 1 000 invités par événement (au-delà : sur devis)",
      "Gestion de plusieurs clients",
      "Marque blanche : votre marque sur les cartes",
      "Tout Premium",
      "Support dédié",
      "-20 % sur les options",
    ],
  },
];

/** Prix de la première offre payante, pour « à partir de ». */
export const PRIX_MIN = Math.min(...[...OFFRES_PARTICULIERS, ...OFFRES_PROS].map((o) => o.prix).filter((p) => p > 0));

/** Matrice des fonctionnalités : une valeur par offre, dans l'ordre Gratuit, Essentiel, Premium, Pro Starter, Pro. */
export const MATRICE: { ligne: string; valeurs: (string | boolean)[] }[] = [
  { ligne: "Événements", valeurs: ["1", "1 par achat", "1 par achat", "3 par mois", "Illimités"] },
  { ligne: "Invités par événement", valeurs: ["50", "200", "500", "300", "1 000 (au-delà : sur devis)"] },
  { ligne: "Liste par Excel, lien d'inscription ou à la main", valeurs: [true, true, true, true, true] },
  { ligne: "Cartes", valeurs: ["Modèles simples", "IA, 2 à 3 versions", "IA, illimitées", "IA, illimitées", "IA, illimitées"] },
  { ligne: "Envoi automatique sur WhatsApp", valeurs: [true, true, true, true, true] },
  { ligne: "Relances par message", valeurs: ["1", "3", "Illimitées", "Illimitées", "Illimitées"] },
  { ligne: "Scan des QR codes le jour J", valeurs: [true, true, true, true, true] },
  { ligne: "Statistiques de présence", valeurs: [false, false, true, true, true] },
  { ligne: "Support", valeurs: [false, "Par message", "Prioritaire", "Par message", "Dédié"] },
  { ligne: "Logo Here! sur les cartes", valeurs: ["Oui", "Non", "Non", "Non", "Votre marque"] },
  { ligne: "Plusieurs clients", valeurs: [false, false, false, false, true] },
  { ligne: "Réduction sur les options", valeurs: [false, false, "-15 %", "-15 %", "-20 %"] },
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
    detail: "Le jour J, jusqu'à 6 h de présence : accueil, sécurité, scan des QR codes. Comptez environ 1 agent pour 150 à 200 invités.",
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
