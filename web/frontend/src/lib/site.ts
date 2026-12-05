// Adresse publique du site, lue au build (argument PUBLIC_APP_URL du Dockerfile) : URL canoniques, sitemap,
// image de partage. Changer de domaine demande donc de reconstruire l'image du frontend.
export const SITE_URL = (process.env.PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");

