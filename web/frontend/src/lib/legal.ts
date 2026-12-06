// Informations sur l'éditeur, reprises par les pages légales (mentions légales, confidentialité, conditions).
// null : pas encore connu (Here! n'est pas encore immatriculé au 06/12/2026). La page affiche alors
// « à compléter » bien en vue : remplir ici, puis faire relire les trois pages par un juriste.
export const LEGAL = {
  /** Raison sociale ou nom commercial. */
  company: null as string | null,
  /** SARL, SAS, entreprise individuelle… avec le capital s'il y en a un. */
  form: null as string | null,
  /** Numéro RCCM. */
  rccm: null as string | null,
  /** Compte contribuable (NCC). */
  ncc: null as string | null,
  /** Adresse du siège. */
  address: null as string | null,
  /** Directeur de la publication (nom et fonction). */
  director: null as string | null,
  /** E-mail pour les données personnelles et les réclamations. */
  email: null as string | null,
  /** Hébergeur du site : nom, adresse, pays. */
  host: null as string | null,
  /** Date de la dernière mise à jour des pages. */
  updated: "6 décembre 2026",
} as const;

export const LEGAL_PAGES = [
  { href: "/mentions-legales", label: "Mentions légales" },
  { href: "/confidentialite", label: "Confidentialité" },
  { href: "/conditions", label: "Conditions générales" },
] as const;
