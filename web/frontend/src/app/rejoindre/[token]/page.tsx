import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Icon } from "@/components/icons";
import { apiFetch } from "@/lib/api";
import { CARD_LIBRARY } from "@/lib/card/library";
import { formatDate } from "@/lib/events";
import type { PublicRegistration } from "@/lib/registration";
import { registerGuest } from "./actions";
import { RegisterForm } from "./form";

export const metadata: Metadata = { title: "Inscription · Here!", robots: { index: false } };

// Lien d'inscription partagé par l'organisateur : la personne donne son nom, son numéro WhatsApp et sa réponse.
// Sa demande attend la validation de l'organisateur ; validée, elle reçoit sa carte sur WhatsApp.
export default function RegistrationPage({ params, searchParams }: PageProps<"/rejoindre/[token]">) {
  return (
    <Suspense fallback={<main className="flex-1 bg-background" aria-busy="true" />}>
      <Registration params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Registration({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ token }, query] = await Promise.all([params, searchParams]);
  const response = await apiFetch(`/v1/registration/${encodeURIComponent(token)}`);
  if (response.status === 404) notFound();
  if (!response.ok) throw new Error(`API /v1/registration : ${response.status}`);
  const event = (await response.json()) as PublicRegistration;
  const style = CARD_LIBRARY[event.event_type];
  const place = [event.location_name, event.location_address].filter(Boolean).join(", ");

  let body;
  if (query.envoye === "1") {
    body = (
      <div className="grid justify-items-center gap-3 py-6 text-center">
        <div className="flex size-16 items-center justify-center rounded-full bg-surface text-success">
          <Icon name="valide" width={28} height={28} />
        </div>
        <h1 className="font-heading text-[26px] leading-tight font-bold">Demande envoyée</h1>
        <p className="text-[17px] text-text-muted">
          L&apos;organisateur va la valider. Vous recevrez ensuite votre carte d&apos;invitation sur WhatsApp, avec votre QR code
          d&apos;entrée.
        </p>
      </div>
    );
  } else if (!event.open) {
    body = (
      <div className="grid justify-items-center gap-3 py-6 text-center">
        <div className="flex size-16 items-center justify-center rounded-full bg-surface text-text-muted">
          <Icon name="horloge" width={28} height={28} />
        </div>
        <h1 className="font-heading text-[24px] font-bold">Les inscriptions sont fermées</h1>
        <p className="text-[17px] text-text-muted">Pour toute question, contactez directement l&apos;organisateur.</p>
      </div>
    );
  } else {
    body = (
      <div className="grid gap-6">
        <div>
          <h1 className="font-heading text-[26px] font-bold tracking-[-0.01em]">Inscrivez-vous</h1>
          <p className="mt-1 text-[17px] text-text-muted">
            Indiquez qui vous êtes et si vous viendrez. L&apos;organisateur valide chaque demande.
          </p>
        </div>
        <ul className="grid gap-3 rounded-lg bg-surface px-5 py-4 text-[17px]">
          <li className="flex items-start gap-3">
            <Icon name="calendrier" width={22} height={22} className="mt-0.5 shrink-0 text-text-muted" />
            {formatDate(event.starts_at)}
          </li>
          {place ? (
            <li className="flex items-start gap-3">
              <Icon name="lieu" width={22} height={22} className="mt-0.5 shrink-0 text-text-muted" />
              <span className="break-words">{place}</span>
            </li>
          ) : null}
          <li className="flex items-start gap-3">
            <Icon name="horloge" width={22} height={22} className="mt-0.5 shrink-0 text-status-pending" />
            Inscription possible jusqu&apos;au {formatDate(event.responses_until).toLowerCase()}
          </li>
        </ul>
        <RegisterForm action={registerGuest.bind(null, token)} />
      </div>
    );
  }

  return (
    <main className="flex flex-1 flex-col bg-background">
      <header className="border-b border-border px-5 py-7 text-center">
        <p className="text-[13px] font-semibold tracking-[0.4em] text-text-muted uppercase">{style.label}</p>
        <p className="mt-2 font-heading text-[30px] leading-[1.1] font-bold break-words">{event.title}</p>
      </header>
      <div className="mx-auto w-full max-w-[480px] flex-1 px-5 py-7">{body}</div>
      <footer className="flex items-center gap-3 border-t border-border px-5 py-5">
        {/* eslint-disable-next-line @next/next/no-img-element -- symbole de la marque */}
        <img src="/icon.svg" alt="" width={40} height={40} className="shrink-0 rounded-[10px]" />
        <p className="text-[15px] text-text-muted">Formulaire sécurisé par Here! Votre numéro n&apos;est vu que par l&apos;organisateur.</p>
      </footer>
    </main>
  );
}
