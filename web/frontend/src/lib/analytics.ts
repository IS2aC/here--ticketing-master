import "server-only";
import { cookies } from "next/headers";
import { TRACK_COOKIE, type TrackedEvent } from "@/lib/analytics-events";

// Conversion à compter dans la mesure d'audience : le serveur la note dans un cookie de courte durée, la page
// suivante l'envoie à Umami puis l'efface (components/analytics/track-signal.tsx). Pas de paramètre dans l'URL :
// le retirer compterait une page vue de plus.
export async function trackOnNextPage(name: TrackedEvent) {
  (await cookies()).set(TRACK_COOKIE, name, { maxAge: 120, path: "/", sameSite: "lax" });
}
