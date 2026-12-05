"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { TRACK_COOKIE, TRACKED_EVENTS } from "@/lib/analytics-events";

declare global {
  interface Window {
    umami?: { track: (name: string) => void };
  }
}

// Envoie à Umami la conversion notée par le serveur (lib/analytics.ts), une seule fois : le cookie est effacé
// avant l'envoi. Relu à chaque changement de page, car le layout du tableau de bord reste monté.
export function TrackSignal() {
  const pathname = usePathname();

  useEffect(() => {
    const match = document.cookie.match(new RegExp(`(?:^|; )${TRACK_COOKIE}=([^;]*)`));
    if (!match) return;
    document.cookie = `${TRACK_COOKIE}=; Max-Age=0; path=/`;
    const name = decodeURIComponent(match[1]);
    if (!(TRACKED_EVENTS as readonly string[]).includes(name)) return;
    // Le script Umami arrive après l'hydratation : on l'attend quelques secondes au plus. Pas d'annulation au
    // changement de page : le cookie est déjà effacé, l'événement doit partir.
    let tries = 0;
    const timer = window.setInterval(() => {
      if (window.umami) window.umami.track(name);
      if (window.umami || ++tries > 20) window.clearInterval(timer);
    }, 250);
  }, [pathname]);

  return null;
}
