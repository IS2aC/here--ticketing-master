import type { CardFacts } from "../../../host/proposals/charter.ts";

// Banc d'essai V1 / V2 (spécification § 13) : 24 briefs fictifs, mêmes faits et même demande pour les deux
// générateurs. Mariage, dot, anniversaire, gala, concert et hommage (sans portrait : avec portrait, la V2 laisse
// la main à la V1, il n'y a rien à comparer). Noms et lieux inventés.

export interface BenchBrief {
  readonly id: string;
  readonly facts: CardFacts;
  /** Demande de l'organisateur ; la V1 exige un texte, d'où une demande minimale pour « laisser choisir ». */
  readonly intent: string;
}

const LET_HERE_CHOOSE = "Une belle carte, je vous laisse choisir le style.";

function facts(type: string, title: string, dateLine: string, placeLines: string[], extra: Partial<CardFacts> = {}): CardFacts {
  return { type, title, dateLine, placeLines, dressCode: null, theme: null, colors: [], rsvpLine: null, description: null, moment: "soirée", ...extra };
}

export const BENCH_BRIEFS: readonly BenchBrief[] = [
  // Mariages
  { id: "mariage-kente-or", facts: facts("mariage", "Mariage d'Aïcha & Koffi", "Samedi 20 mars 2027 à 15 h", ["Église Saint-Paul du Plateau", "Boulevard Angoulvant, Abidjan"], { dressCode: "blanc et or", colors: ["#C9A24A", "#0B0B0B"], rsvpLine: "Merci de confirmer votre présence avant le 1er mars", moment: "après-midi" }), intent: "Pagne kente et or, chic et lumineux." },
  { id: "mariage-bordeaux", facts: facts("mariage", "Mariage de Mariam & Serge", "Samedi 12 juin 2027 à 18 h", ["Sofitel Hôtel Ivoire", "Cocody, Abidjan"], { colors: ["#6E1423", "#F4EFE6"] }), intent: "Bordeaux et crème, très élégant, un peu comme un billet de cinéma." },
  { id: "mariage-civil-minimal", facts: facts("mariage", "Mariage civil de Fatou & Yannick", "Samedi 8 mai 2027 à 10 h", ["Mairie de Cocody", "Boulevard Latrille, Abidjan"], { moment: "matin" }), intent: "Minimaliste, beaucoup de blanc, une typographie raffinée." },
  { id: "mariage-plage", facts: facts("mariage", "Mariage d'Aminata & Jean-Marc", "Samedi 14 août 2027 à 16 h", ["Coucoué Lodge", "Assinie-Mafia"], { dressCode: "tenue de plage chic", moment: "après-midi" }), intent: "Ambiance plage au coucher du soleil, tons sable et corail." },
  { id: "mariage-libre", facts: facts("mariage", "Mariage de Nadia & Olivier", "Samedi 25 septembre 2027 à 17 h", ["Espace Latrille Events", "Deux-Plateaux, Abidjan"]), intent: LET_HERE_CHOOSE },
  // Dots
  { id: "dot-baoule", facts: facts("dot", "Dot de Christelle", "Samedi 13 février 2027 à 11 h", ["Cour familiale Kouassi", "Yamoussoukro"], { dressCode: "pagne traditionnel", moment: "matin" }), intent: "Traditionnel baoulé, chaleureux, couleurs terre et or." },
  { id: "dot-moderne", facts: facts("dot", "Dot d'Adjoua & Patrick", "Samedi 17 avril 2027 à 14 h", ["Résidence Les Ambassadeurs", "Riviera 3, Abidjan"], { colors: ["#0F5132", "#D4A24C"], moment: "après-midi" }), intent: "Vert émeraude et or, moderne mais respectueux de la tradition." },
  { id: "dot-sobre", facts: facts("dot", "Dot de Ruth", "Samedi 3 juillet 2027 à 10 h", ["Domicile de la famille Yao", "Bouaké"], { moment: "matin" }), intent: "Sobre et familial." },
  { id: "dot-libre", facts: facts("dot", "Dot de Grâce & Ibrahim", "Samedi 16 octobre 2027 à 15 h", ["Salle Akwaba", "Marcory, Abidjan"], { moment: "après-midi" }), intent: LET_HERE_CHOOSE },
  // Anniversaires
  { id: "anniv-50-ans", facts: facts("anniversaire", "Les 50 ans de Marie-Christine", "Samedi 6 novembre 2027 à 20 h 30", ["Résidence Les Cocotiers", "Assinie-Mafia"], { dressCode: "chic, touche de doré" }), intent: "Gala doré, champagne, élégant pour mes 50 ans." },
  { id: "anniv-18-ans", facts: facts("anniversaire", "Les 18 ans de Kevin", "Samedi 26 juin 2027 à 21 h", ["Rooftop Le Toit", "Zone 4, Abidjan"]), intent: "Soirée néon, jeune, énergique, violet et bleu électrique." },
  { id: "anniv-enfant", facts: facts("anniversaire", "Les 6 ans de Léa", "Samedi 22 mai 2027 à 15 h", ["Jardin de la famille Diabaté", "Angré, Abidjan"], { moment: "après-midi" }), intent: "Thème jungle pour enfants, joyeux et coloré." },
  { id: "anniv-libre", facts: facts("anniversaire", "Les 40 ans de Rodrigue", "Samedi 17 juillet 2027 à 19 h", ["Villa Bassam", "Grand-Bassam"]), intent: LET_HERE_CHOOSE },
  // Galas et soirées
  { id: "gala-entreprise", facts: facts("seminaire", "Gala annuel Ivoire Telecom", "Samedi 4 décembre 2027 à 19 h", ["Palais de la Culture", "Treichville, Abidjan"], { dressCode: "tenue de soirée", colors: ["#0B1F3A", "#C9A24A"] }), intent: "Gala corporate prestigieux, bleu nuit et or." },
  { id: "gala-caritatif", facts: facts("autre", "Dîner de gala de la Fondation Espoir", "Samedi 20 novembre 2027 à 19 h 30", ["Hôtel Pullman", "Plateau, Abidjan"], { dressCode: "black tie" }), intent: "Noir et blanc, très haut de gamme, sobre." },
  { id: "retrouvailles-promo", facts: facts("retrouvailles", "Retrouvailles de la promo 2007 du Lycée Classique", "Samedi 28 août 2027 à 18 h", ["Le Wafou", "Marcory, Abidjan"]), intent: "Nostalgique, années 2000, convivial." },
  // Concerts et festivals
  { id: "concert-jazz", facts: facts("concert_prive", "Soirée jazz avec le Quartet Lagune", "Samedi 11 septembre 2027 à 20 h", ["Institut français", "Plateau, Abidjan"]), intent: "Jazz club feutré, années 50, cuivres et bleu nuit." },
  { id: "concert-coupe-decale", facts: facts("concert_prive", "Showcase privé Coupé-Décalé", "Samedi 30 octobre 2027 à 22 h", ["Le Life Club", "Zone 4, Abidjan"]), intent: "Festif, énergique, couleurs vives, ambiance club." },
  { id: "festival-saveurs", facts: facts("festival", "Festival des Saveurs d'Abidjan", "Samedi 23 janvier 2027 à 12 h", ["Parc des expositions", "Port-Bouët, Abidjan"], { moment: "après-midi" }), intent: "Street food, joyeux, affiche de festival." },
  { id: "concert-libre", facts: facts("concert_prive", "Concert acoustique de Nina", "Samedi 27 février 2027 à 19 h", ["Galerie Cécile Fakhoury", "Cocody, Abidjan"]), intent: LET_HERE_CHOOSE },
  // Hommages (sans portrait)
  { id: "hommage-sobre", facts: facts("funerailles", "Hommage à Papa Kouadio Yao", "Samedi 6 mars 2027 à 9 h", ["Paroisse Sainte-Famille", "Riviera 2, Abidjan"], { moment: "matin" }), intent: "Sobre et digne, blanc et gris." },
  { id: "hommage-celebration", facts: facts("funerailles", "Célébration de la vie de Maman Akissi", "Samedi 3 avril 2027 à 10 h", ["Cour familiale", "Dabou"], { moment: "matin" }), intent: "Une célébration de sa vie, lumineuse, avec des fleurs blanches." },
  { id: "hommage-libre", facts: facts("funerailles", "Obsèques de Monsieur Bamba Souleymane", "Samedi 9 janvier 2027 à 8 h", ["Mosquée de la Riviera Golf", "Abidjan"], { moment: "matin" }), intent: "Respectueux et sobre." },
  // Baptême
  { id: "bapteme-doux", facts: facts("bapteme", "Baptême de Gabriel", "Samedi 18 décembre 2027 à 11 h", ["Cathédrale Saint-Paul", "Plateau, Abidjan"], { moment: "matin" }), intent: "Doux, bleu pâle et blanc, tendre." },
];
