import { parseManifest } from "./schema.ts";

// Index des références curatées. Pour en ajouter une : l'image dans docs/here-creative-engine-v2/references/,
// puis une entrée ici, décrite par ses principes (jamais « copier telle carte »). Licence inconnue : principes
// seulement, providerInput à false.

export const REFERENCES = parseManifest([
  {
    id: "talon-mariage-bordeaux",
    assetKey: "references/qr-talon-mariage.jpg",
    source: "Fournie par l'utilisateur le 04/12/2026 (carte de mariage en billet, Pinterest)",
    licence: "inconnue",
    providerInput: false,
    events: ["mariage", "dot", "bapteme", "anniversaire"],
    styles: ["romantique", "billet", "calligraphie"],
    palette: ["#6E1423", "#F4EFE6", "#2A2A2A"],
    layout: "split",
    hierarchy: "Formule d'annonce en arc, noms en calligraphie, puis date et lieu alignés à gauche ; le talon à droite porte horaires et QR.",
    density: "balanced",
    principles: [
      "Le QR vit dans un talon détachable, séparé par une perforation en pointillés et des encoches : il fait partie du billet, pas une vignette posée.",
      "Le talon reprend la palette de la carte : coins du QR et textes dans la couleur d'accent, fond crème identique.",
      "Deux couleurs seulement (bordeaux profond et crème) et un trait fin : le chic vient de la retenue.",
      "Les informations pratiques (date, lieu, horaires) sont alignées en lignes courtes avec de petits pictogrammes, comme sur un billet.",
    ],
    humanScore: 5,
    addedAt: "2026-12-04",
  },
  {
    id: "billets-soiree-rouge-or",
    assetKey: "references/qr-talon-billets.jpg",
    source: "Fournie par l'utilisateur le 04/12/2026 (billets de soirée Saint-Valentin)",
    licence: "inconnue",
    providerInput: false,
    events: ["concert_prive", "festival", "anniversaire", "retrouvailles", "autre"],
    styles: ["soirée", "billet", "luxe festif"],
    palette: ["#8B0A14", "#D4A24C", "#FFFFFF"],
    layout: "split",
    hierarchy: "Titre de la soirée en grand, or sur rouge profond, puis date et lieu en ligne ; à droite, le talon blanc avec « Scannez ici » au-dessus du QR.",
    density: "balanced",
    principles: [
      "Le talon du QR est une zone claire franche, bordée par une perforation : le QR y est centré, encadré dans la couleur d'accent, avec une invitation courte au-dessus.",
      "Contraste fort entre la partie événement (fond riche, titre or) et la partie accès (fond clair, sobre) : chacune a son rôle.",
      "L'or est réservé au titre et à un détail : il ne couvre pas toute la carte.",
    ],
    humanScore: 5,
    addedAt: "2026-12-04",
  },
]);
