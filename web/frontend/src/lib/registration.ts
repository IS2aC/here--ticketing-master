import type { EventType } from "@/lib/event-types";

// Lien d'inscription : un lien par catégorie, des demandes validées par l'organisateur (API /v1/…registration…).

export type RegistrationLinkOut = {
  id: string;
  category_id: string;
  category: string;
  token: string;
  created_at: string;
  active: boolean;
  pending: number;
  approved: number;
};

export type RegistrationRequestOut = {
  id: string;
  category: string;
  display_name: string;
  phone: string;
  attending: boolean;
  seats: number;
  message: string | null;
  status: "pending" | "approved" | "rejected";
  created_at: string;
  decided_at: string | null;
  guest_id: string | null;
};

export type PublicRegistration = {
  event_type: EventType;
  title: string;
  starts_at: string;
  location_name: string | null;
  location_address: string | null;
  open: boolean;
  responses_until: string;
};

export function registrationUrl(token: string): string {
  return new URL(`/rejoindre/${token}`, process.env.PUBLIC_APP_URL ?? "http://localhost:3000").toString();
}
