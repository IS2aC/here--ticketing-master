import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// Seules les pages publiques sont à indexer ; les pages privées sont aussi marquées noindex quand elles ont un jeton.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/tableau-de-bord", "/admin", "/api/", "/i/", "/scan/", "/rejoindre/"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
