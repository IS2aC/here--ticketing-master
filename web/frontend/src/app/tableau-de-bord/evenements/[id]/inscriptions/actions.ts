"use server";

import { redirect } from "next/navigation";
import { apiFetch } from "@/lib/api";
import { getSessionToken } from "@/lib/session";

export type LinkState = { message?: string };

const page = (eventId: string, query = "") => `/tableau-de-bord/evenements/${eventId}/inscriptions${query}`;

/** Lien d'une catégorie ; l'ancien lien de cette catégorie est désactivé. */
export async function createRegistrationLink(eventId: string, _: LinkState, formData: FormData): Promise<LinkState> {
  const categoryId = String(formData.get("category_id") ?? "");
  if (!categoryId) return { message: "Choisissez une catégorie." };
  let response: Response;
  try {
    response = await apiFetch(`/v1/events/${encodeURIComponent(eventId)}/registration-links`, {
      method: "POST",
      token: await getSessionToken(),
      body: JSON.stringify({ category_id: categoryId }),
    });
  } catch {
    return { message: "Le service est momentanément indisponible. Aucun lien n'a été créé." };
  }
  if (response.status === 401) redirect("/connexion");
  if (!response.ok) return { message: "Le service est momentanément indisponible. Aucun lien n'a été créé." };
  redirect(page(eventId));
}

export async function revokeRegistrationLink(eventId: string, linkId: string): Promise<void> {
  const response = await apiFetch(`/v1/events/${encodeURIComponent(eventId)}/registration-links/${encodeURIComponent(linkId)}/revoke`, {
    method: "POST",
    token: await getSessionToken(),
  });
  if (response.status === 401) redirect("/connexion");
  redirect(page(eventId));
}

/** Valider ou refuser une demande. Un refus d'API (doublon, déjà traitée) s'affiche en haut de la page. */
export async function decideRequest(eventId: string, requestId: string, decision: "approve" | "reject"): Promise<void> {
  const response = await apiFetch(`/v1/registration-requests/${encodeURIComponent(requestId)}/${decision}`, {
    method: "POST",
    token: await getSessionToken(),
  });
  if (response.status === 401) redirect("/connexion");
  if (response.status === 409) {
    const { detail } = (await response.json()) as { detail: { message: string } };
    redirect(page(eventId, `?erreur=${encodeURIComponent(detail.message)}`));
  }
  redirect(page(eventId, response.ok ? "" : "?erreur=indisponible"));
}
