// Adresse publique du site, lue au build (argument PUBLIC_APP_URL du Dockerfile) : URL canoniques, sitemap,
// image de partage. Changer de domaine demande donc de reconstruire l'image du frontend.
export const SITE_URL = (process.env.PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");

// Contacts publics de l'équipe Here!, affichés dans le pied de page de la landing quand ils sont renseignés.
// WhatsApp au format international sans espaces ni « + » (ex. 2250700000000), pour le lien wa.me.
export const SUPPORT_WHATSAPP = "";
export const SUPPORT_EMAIL = "";
