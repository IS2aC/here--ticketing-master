import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Image Docker minimale : .next/standalone + server.js (voir Dockerfile).
  output: "standalone",
  // Rendu des cartes côté serveur (studio V2) : module natif, chargé tel quel par Node, jamais empaqueté.
  serverExternalPackages: ["skia-canvas"],
  // Polices lues à l'exécution pour dessiner les cartes d'invitation (src/lib/card/fonts.ts), et skills de
  // génération des cartes (src/lib/card/skills.ts).
  outputFileTracingIncludes: { "/**": ["./src/styles/brand/fonts/*.ttf", "./src/lib/card/skills/*.md", "./src/creative-engine/server/studio/skills/content/**/*.md"] },
  // Mesure d'audience : le script et la collecte d'Umami passent par le site lui-même (même domaine, pas de
  // domaine tiers que les bloqueurs écartent). here-umami est le service du docker-compose.
  async rewrites() {
    const umami = process.env.UMAMI_INTERNAL_URL ?? "http://here-umami:3000";
    return [
      { source: "/u/script.js", destination: `${umami}/script.js` },
      { source: "/u/api/send", destination: `${umami}/api/send` },
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // Import de la liste d'invités : fichiers jusqu'à 5 Mo (limite de l'API).
    serverActions: { bodySizeLimit: "6mb" },
  },
  turbopack: {
    rules: {
      // Tailwind ne traite que la feuille globale (elle importe les fonts et tokens de la marque) : les CSS
      // modules de l'éditeur de cartes (src/creative-engine) gardent le traitement natif de Next.
      "globals.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
