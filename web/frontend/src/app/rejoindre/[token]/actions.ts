"use server";

import { redirect } from "next/navigation";
import { apiFetch, clientHeaders } from "@/lib/api";

export type RegisterState = {
  message?: string;
  field?: "last_name" | "phone";
  values?: Record<string, string>;
};

// Formulaire du lien d'inscription (page publique : le jeton est la seule clé).
export async function registerGuest(token: string, _: RegisterState, formData: FormData): Promise<RegisterState> {
  const text = (name: string) => String(formData.get(name) ?? "").trim();
  const values = {
    first_names: text("first_names"),
    last_name: text("last_name"),
    phone: text("phone"),
    attending: text("attending"),
    seats: text("seats"),
    message: text("message"),
  };
  if (values.attending !== "oui" && values.attending !== "non") {
    return { message: "Indiquez si vous viendrez.", values };
  }
  const attending = values.attending === "oui";
  let response: Response;
  try {
    response = await apiFetch(`/v1/registration/${encodeURIComponent(token)}`, {
      method: "POST",
      headers: await clientHeaders(),
      body: JSON.stringify({
        first_names: values.first_names || null,
        last_name: values.last_name || null,
        phone: values.phone,
        attending,
        seats: attending ? Math.min(20, Math.max(1, Number(values.seats) || 1)) : 1,
        message: values.message || null,
      }),
    });
  } catch {
    return { message: "Votre demande n'a pas pu être envoyée. Vérifiez votre connexion et réessayez.", values };
  }
  if (response.status === 400) {
    const { detail } = (await response.json()) as { detail: { field: "last_name" | "phone"; message: string } };
    return { field: detail.field, message: detail.message, values };
  }
  if (response.status === 422) return { field: "phone", message: "Indiquez votre numéro WhatsApp.", values };
  if (response.status === 409) return { message: "Les inscriptions sont fermées pour cet événement.", values };
  if (response.status === 429) return { message: "Trop de demandes depuis cet appareil. Réessayez dans une heure.", values };
  if (!response.ok) return { message: "Votre demande n'a pas pu être envoyée. Réessayez dans un instant.", values };
  redirect(`/rejoindre/${encodeURIComponent(token)}?envoye=1`);
}
