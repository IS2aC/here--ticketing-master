import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/inscription`, changeFrequency: "yearly", priority: 0.6 },
    { url: `${SITE_URL}/connexion`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_URL}/apporteurs-affaires`, changeFrequency: "monthly", priority: 0.3 },
    { url: `${SITE_URL}/mentions-legales`, changeFrequency: "yearly", priority: 0.1 },
    { url: `${SITE_URL}/confidentialite`, changeFrequency: "yearly", priority: 0.1 },
    { url: `${SITE_URL}/conditions`, changeFrequency: "yearly", priority: 0.1 },
  ];
}
