import "server-only";
import type { CardLayout } from "./card/layout";
import { notFound } from "next/navigation";
import { apiFetch } from "./api";
import { getSessionToken } from "./session";
import { EVENT_TIME_ZONE, type EventType } from "./event-types";
import type { PlanId } from "./offres";

export type EventOut = {
  id: string;
  title: string;
  type: EventType;
  status: "draft" | "active" | "done" | "cancelled";
  starts_at: string;
  duration_minutes: number | null;
  location_name: string | null;
  location_address: string | null;
  expected_guests: number | null;
  dress_code: string; // « Dress code Libre » si l'organisateur n'en précise pas
  theme: string | null;
  colors: string[]; // code couleur, 3 au plus (#RRGGBB)
  description: string | null;
  categories: { id: string; name: string; guests: number }[];
  stats: { arrived: number; guests: number; confirmed: number; declined: number; pending: number };
  created_at: string;
  updated_at: string;
  rsvp_deadline: string | null;
  track_entries: boolean; // « Gérer les entrées et sorties »
  plan: PlanId; // offre (docs/plan-offres-app.md)
  usage: PlanUsage;
};

/** Ce que l'offre de l'événement permet, et ce qui est consommé (API : app/plans.py). */
export type PlanUsage = {
  name: string;
  guests: number; // la liste, plus les invités retirés après l'envoi de leur invitation
  guest_limit: number;
  ai_generations: number;
  ai_limit: number | null; // null : illimitées
  reminder_dates_limit: number;
};

/** Offre que prendra le prochain événement, ou pourquoi la création est bloquée. */
export type NextPlan = {
  plan: PlanId | null;
  source: "subscription" | "credit" | "free" | null;
  message: string | null;
  credits: Partial<Record<PlanId, number>>;
  subscription_until: string | null;
};

export async function getNextPlan(): Promise<NextPlan | null> {
  const response = await get("/v1/events/next-plan");
  return response.ok ? response.json() : null;
}

async function get(path: string): Promise<Response> {
  return apiFetch(path, { token: await getSessionToken() });
}

export async function getEvents(): Promise<EventOut[]> {
  const response = await get("/v1/events");
  if (!response.ok) throw new Error(`API /v1/events : ${response.status}`);
  return response.json();
}

export type EventSummary = { months: { month: string; events: number; guests: number }[] };

/** Événements créés et invités ajoutés par mois, sur 6 mois (tableau de bord). */
export async function getEventsSummary(): Promise<EventSummary> {
  const response = await get("/v1/events/summary");
  if (!response.ok) throw new Error(`API /v1/events/summary : ${response.status}`);
  return response.json();
}

export async function getEvent(id: string): Promise<EventOut> {
  const response = await get(`/v1/events/${encodeURIComponent(id)}`);
  if (response.status === 404 || response.status === 422) notFound();
  if (!response.ok) throw new Error(`API /v1/events/${id} : ${response.status}`);
  return response.json();
}

/** Compte une génération de carte par l'IA avant de la lancer. null : permise ; sinon le message du refus
 * (l'offre de l'événement n'en a plus). */
export async function countAiGeneration(id: string): Promise<string | null> {
  const response = await apiFetch(`/v1/events/${encodeURIComponent(id)}/card/ai-generations`, {
    method: "POST",
    token: await getSessionToken(),
  });
  if (response.ok) return null;
  const body = (await response.json().catch(() => null)) as { detail?: { message?: string } } | null;
  return body?.detail?.message ?? "La génération a échoué. Réessayez.";
}

const dateFormat = new Intl.DateTimeFormat("fr-FR", {
  timeZone: EVENT_TIME_ZONE,
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});
const timeFormat = new Intl.DateTimeFormat("fr-FR", { timeZone: EVENT_TIME_ZONE, hour: "2-digit", minute: "2-digit" });

export function formatDate(iso: string): string {
  const text = dateFormat.format(new Date(iso));
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const shortDateFormat = new Intl.DateTimeFormat("fr-FR", {
  timeZone: EVENT_TIME_ZONE,
  day: "numeric",
  month: "short",
  year: "numeric",
});

/** « 31 oct. 2026 » : pour les espaces étroits (sans le jour, dont la longueur varie). */
export function formatShortDate(iso: string): string {
  return shortDateFormat.format(new Date(iso));
}

export function formatTime(iso: string): string {
  return timeFormat.format(new Date(iso)).replace(":", " h ");
}

// Valeurs des champs date et heure du formulaire (heure d'Abidjan = UTC).
export function toDateInput(iso: string): string {
  return new Date(iso).toISOString().slice(0, 10);
}

export function toTimeInput(iso: string): string {
  return new Date(iso).toISOString().slice(11, 16);
}

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h} h${m ? ` ${String(m).padStart(2, "0")}` : ""}` : `${m} min`;
}

export type CardSettings = {
  title: string | null;
  palette: string | null;
  locked: boolean;
  custom: boolean; // « Mon propre modèle » : fond importé
  layout: CardLayout | null;
  cropped: boolean;
};

/** Intitulé et palette de la carte de l'événement ; `locked` : invitations parties, plus de modification. */
export async function getCardSettings(eventId: string): Promise<CardSettings> {
  const response = await get(`/v1/events/${encodeURIComponent(eventId)}/card`);
  if (!response.ok) throw new Error(`API /v1/events/${eventId}/card : ${response.status}`);
  return response.json();
}
