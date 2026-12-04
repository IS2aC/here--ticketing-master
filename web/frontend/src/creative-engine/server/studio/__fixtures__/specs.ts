import type { CardFacts } from "../../../host/proposals/charter.ts";
import type { DesignSpec } from "../contracts.ts";

// Exemples de DesignSpec, une par famille de mise en page : ce qu'un Design Planner devra produire (phase 3).
// Les faits sont synthétiques ; ils couvrent accents, apostrophes, noms composés et lieux sur deux lignes.

export const MARIAGE: CardFacts = {
  type: "mariage",
  title: "Mariage d'Aïcha & Koffi",
  dateLine: "Samedi 20 mars 2027 à 15 h",
  placeLines: ["Église Saint-Paul du Plateau", "Boulevard Angoulvant, Abidjan"],
  dressCode: "blanc et or",
  theme: null,
  colors: ["#C9A24A", "#0B0B0B"],
  rsvpLine: "Merci de confirmer votre présence avant le 1er mars",
  description: null,
};

export const ANNIVERSAIRE_LONG: CardFacts = {
  type: "anniversaire",
  title: "Les 50 ans de Marie-Christine N'Guessan-Kouadio",
  dateLine: "Vendredi 12 novembre 2027 à 20 h 30",
  placeLines: ["Résidence Les Cocotiers, Assinie-Mafia", "Route d'Assinie, après le pont"],
  dressCode: "Dress code Libre",
  theme: null,
  colors: [],
  rsvpLine: null,
  description: null,
};

/** Formules d'un anniversaire, à la place de celles du mariage. */
export const ANNIVERSAIRE_COPY = { eyebrow: "Venez fêter", guestLabel: "Invitation personnelle pour", closing: "Votre présence sera le plus beau cadeau" };

export const SAMPLE = { name: "Awa Koné", table: "Table 4 · Famille" };
export const LONG_SAMPLE = { name: "Marie-Josée Kouassi-N'Guessan", table: "Table d'honneur · Famille de la mariée" };

const base = {
  version: 2 as const,
  params: { imageSide: "left" as const, titleScale: 1, density: "balanced" as const },
  copy: { eyebrow: "Nous nous marions", guestLabel: "Invitation personnelle pour", closing: "Votre présence nous comblera de joie" },
  assets: [{ id: "fond", role: "background" as const, description: "Pagne kente et or, lumière chaude de fin d'après-midi, zone calme sur le tiers gauche" }],
};

export const SPECS: Record<DesignSpec["layout"], DesignSpec> = {
  centered: {
    ...base,
    conceptId: "ivoire-or",
    layout: "centered",
    palette: { background: "#FBF7EF", ink: "#1E1A14", muted: "#5C5346", accent: "#8A6A22" },
    fonts: { title: "Playfair Display", text: "Poppins", accent: "Cormorant Garamond", guest: "Playfair Display" },
    treatment: "none",
  },
  editorial: {
    ...base,
    conceptId: "magazine",
    layout: "editorial",
    params: { ...base.params, imageSide: "top" },
    palette: { background: "#F4EEE4", ink: "#151515", muted: "#4F4A43", accent: "#7B2D26" },
    fonts: { title: "Bodoni Moda", text: "Montserrat", accent: "EB Garamond", guest: "Playfair Display" },
    treatment: "none",
  },
  split: {
    ...base,
    conceptId: "diptyque",
    layout: "split",
    palette: { background: "#0F1B2D", ink: "#F6F1E7", muted: "#C9C2B4", accent: "#D9B45A" },
    fonts: { title: "Cinzel", text: "Raleway", accent: "Cormorant Garamond", guest: "Poppins" },
    treatment: "none",
  },
  asymmetric: {
    ...base,
    conceptId: "affiche",
    layout: "asymmetric",
    params: { ...base.params, titleScale: 1.1 },
    palette: { background: "#101010", ink: "#FFFFFF", muted: "#E2DCD2", accent: "#F2C14E" },
    fonts: { title: "Anton", text: "Josefin Sans", accent: "Josefin Sans", guest: "Poppins" },
    treatment: "none",
  },
  "full-bleed": {
    ...base,
    conceptId: "nuit",
    layout: "full-bleed",
    palette: { background: "#120B1E", ink: "#FFFFFF", muted: "#E4DDF0", accent: "#F5B84B" },
    fonts: { title: "Abril Fatface", text: "Poppins", accent: "Poppins", guest: "Poppins" },
    treatment: "gradient",
  },
  "type-first": {
    ...base,
    conceptId: "lettre",
    layout: "type-first",
    params: { ...base.params, density: "airy" },
    palette: { background: "#F7F1E8", ink: "#2A2118", muted: "#6B5E4E", accent: "#9C6B1F" },
    fonts: { title: "Great Vibes", text: "EB Garamond", accent: "EB Garamond", guest: "Great Vibes" },
    treatment: "none",
    assets: [],
  },
  framed: {
    ...base,
    conceptId: "terre-heritage",
    layout: "framed",
    palette: { background: "#6B2A1E", ink: "#FBEFE3", muted: "#F0D7C2", accent: "#E8B07E" },
    fonts: { title: "Cormorant Garamond", text: "Poppins", accent: "Poppins", guest: "Playfair Display" },
    treatment: "none",
  },
  numeral: {
    ...base,
    conceptId: "chapitre",
    layout: "numeral",
    params: { ...base.params, imageSide: "right" },
    palette: { background: "#4A0D24", ink: "#FFFFFF", muted: "#F6D6E0", accent: "#FF9EC4" },
    fonts: { title: "Playfair Display", text: "Poppins", accent: "Poppins", guest: "Poppins" },
    treatment: "none",
  },
};
