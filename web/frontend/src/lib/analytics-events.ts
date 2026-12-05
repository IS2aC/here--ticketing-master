// Conversions suivies dans Umami, partagées entre le serveur (lib/analytics.ts) et le navigateur
// (components/analytics/track-signal.tsx). Module neutre : une constante importée d'un module « use client »
// deviendrait une référence client côté serveur.
export const TRACK_COOKIE = "here_suivi";
export const TRACKED_EVENTS = ["inscription", "evenement-cree"] as const;
export type TrackedEvent = (typeof TRACKED_EVENTS)[number];
