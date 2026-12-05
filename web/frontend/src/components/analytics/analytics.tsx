import Script from "next/script";
import { connection } from "next/server";

// Script Umami, lu à la requête : l'identifiant du site se règle dans l'environnement, sans reconstruire.
// À placer seulement sur les pages sans jeton dans l'URL (jamais /i/, /scan/, /rejoindre/) : à rendre dans un <Suspense>.
export async function Analytics() {
  await connection();
  const websiteId = process.env.UMAMI_WEBSITE_ID;
  if (!websiteId) return null;
  // data-host-url : la collecte part vers /u/api/send, relayée à here-umami (next.config.ts).
  return <Script src="/u/script.js" data-website-id={websiteId} data-host-url="/u" data-do-not-track="true" strategy="afterInteractive" />;
}
