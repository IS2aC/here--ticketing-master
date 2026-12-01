import type { Metadata } from "next";
import { Suspense } from "react";
import { BackToEvent } from "@/components/back-link";
import { Icon, type IconName } from "@/components/icons";
import { EVENT_TIME_ZONE } from "@/lib/event-types";
import { getEvent } from "@/lib/events";
import { getRegistrationLinks, getRegistrationRequests } from "@/lib/guests";
import { maskPhone } from "@/lib/phone";
import { registrationUrl, type RegistrationRequestOut } from "@/lib/registration";
import { CopyButton } from "../acces/link-tools";
import { createRegistrationLink, decideRequest, revokeRegistrationLink } from "./actions";
import { NewRegistrationLink } from "./new-link";

export const metadata: Metadata = { title: "Lien d'inscription · Here!" };

const when = new Intl.DateTimeFormat("fr-FR", {
  timeZone: EVENT_TIME_ZONE,
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

const STATUS: Record<RegistrationRequestOut["status"], { icon: IconName; label: string; tone: string }> = {
  pending: { icon: "horloge", label: "À valider", tone: "text-status-pending" },
  approved: { icon: "valide", label: "Validée", tone: "text-status-confirmed" },
  rejected: { icon: "decline", label: "Refusée", tone: "text-text-muted" },
};

export default function RegistrationPage({ params, searchParams }: PageProps<"/tableau-de-bord/evenements/[id]/inscriptions">) {
  return (
    <Suspense fallback={<div className="h-[480px] rounded-lg bg-background" aria-busy="true" />}>
      <Registration params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Registration({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const [event, links, requests, query] = await Promise.all([
    getEvent(id),
    getRegistrationLinks(id),
    getRegistrationRequests(id),
    searchParams,
  ]);
  const active = links.filter((l) => l.active);
  const pending = requests.filter((r) => r.status === "pending");
  const categories = event.categories.map((c) => ({ id: c.id, name: c.name, hasLink: active.some((l) => l.category_id === c.id) }));
  const error =
    typeof query.erreur === "string"
      ? query.erreur === "indisponible"
        ? "Le service est momentanément indisponible. Réessayez."
        : query.erreur
      : null;

  return (
    <>
      <header>
        <BackToEvent eventId={event.id} />
        <h1 className="mt-1 font-heading text-[26px] font-bold tracking-[-0.01em]">Lien d&apos;inscription</h1>
        <p className="mt-1 max-w-2xl text-[14px] text-text-muted">
          Partagez un lien sur WhatsApp : chaque personne donne son nom, son numéro et sa réponse. Vous validez chaque demande ; la personne
          rejoint alors votre liste et reçoit sa carte comme les autres invités.
        </p>
      </header>

      {error ? (
        <p
          role="alert"
          className="flex items-center gap-2 rounded-md bg-background px-4 py-3 text-[14px] font-semibold text-error shadow-sm"
        >
          <Icon name="alerte" width={18} height={18} />
          {error}
        </p>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section className="grid content-start gap-4 rounded-lg bg-background p-5 shadow-sm sm:p-6">
          <h2 className="font-heading text-[16px] font-semibold">
            Demandes{" "}
            {pending.length ? <span className="font-data text-status-pending tabular-nums">· {pending.length} à valider</span> : null}
          </h2>
          {requests.length ? (
            <ul className="grid gap-3">
              {requests.map((r) => {
                const s = STATUS[r.status];
                return (
                  <li
                    key={r.id}
                    className={`grid gap-2 rounded-md p-4 shadow-[inset_0_0_0_1px_var(--color-border)] ${r.status === "rejected" ? "opacity-60" : ""}`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-heading text-[15px] font-semibold break-words">{r.display_name}</p>
                        <p className="text-[13px] text-text-muted">
                          <span className="font-data tabular-nums">{maskPhone(r.phone)}</span> · {r.category} ·{" "}
                          {when.format(new Date(r.created_at))}
                        </p>
                      </div>
                      <p className={`flex items-center gap-1.5 text-[13px] font-semibold ${s.tone}`}>
                        <Icon name={s.icon} width={16} height={16} />
                        {s.label}
                      </p>
                    </div>
                    <p
                      className={`flex items-center gap-1.5 text-[14px] ${r.attending ? "text-status-confirmed" : "text-status-declined"}`}
                    >
                      <Icon name={r.attending ? "valide" : "decline"} width={16} height={16} />
                      {r.attending ? `Vient · ${r.seats} personne${r.seats > 1 ? "s" : ""}` : "Ne vient pas"}
                    </p>
                    {r.message ? <p className="rounded-sm bg-surface px-3 py-2 text-[14px] break-words">« {r.message} »</p> : null}
                    {r.status === "pending" ? (
                      <div className="flex flex-wrap gap-2">
                        <form action={decideRequest.bind(null, event.id, r.id, "approve")}>
                          <button
                            type="submit"
                            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-4 text-[13px] font-semibold text-white hover:opacity-90"
                          >
                            <Icon name="valide" width={16} height={16} />
                            Valider
                          </button>
                        </form>
                        <form action={decideRequest.bind(null, event.id, r.id, "reject")}>
                          <button type="submit" className="h-9 px-3 text-[13px] font-semibold text-error hover:underline">
                            Refuser
                          </button>
                        </form>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="rounded-md bg-surface px-4 py-6 text-center text-[14px] text-text-muted">
              Aucune demande pour l&apos;instant. Elles apparaissent ici dès qu&apos;une personne remplit le formulaire.
            </p>
          )}
        </section>

        <aside className="grid content-start gap-4 rounded-lg bg-background p-5 shadow-sm">
          <div>
            <h2 className="font-heading text-[16px] font-semibold">Vos liens</h2>
            <p className="mt-1 text-[13px] text-text-muted">Un lien par catégorie : les personnes inscrites y sont rangées.</p>
          </div>
          <NewRegistrationLink action={createRegistrationLink.bind(null, event.id)} categories={categories} />
          {active.length ? (
            <ul className="grid gap-3">
              {active.map((link) => {
                const url = registrationUrl(link.token);
                return (
                  <li key={link.id} className="grid gap-2 rounded-md p-4 shadow-[inset_0_0_0_1px_var(--color-border)]">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-heading text-[15px] font-semibold">{link.category}</p>
                      <p className="text-[12px] text-text-muted">
                        <span className="font-data tabular-nums">{link.approved}</span> validée{link.approved > 1 ? "s" : ""}
                      </p>
                    </div>
                    <p className="truncate rounded-sm bg-surface px-3 py-2 font-mono text-[12px] text-text-muted">{url}</p>
                    <div className="flex flex-wrap items-center gap-2">
                      <CopyButton value={url} />
                      <a
                        href={`https://wa.me/?text=${encodeURIComponent(`Inscrivez-vous à « ${event.title} » : ${url}`)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold shadow-[inset_0_0_0_1px_var(--color-border)] hover:bg-surface"
                      >
                        <Icon name="message" width={16} height={16} />
                        Partager
                      </a>
                      <form action={revokeRegistrationLink.bind(null, event.id, link.id)} className="ml-auto">
                        <button type="submit" className="h-9 px-2 text-[13px] font-semibold text-error hover:underline">
                          Désactiver
                        </button>
                      </form>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : null}
          <p className="flex items-start gap-1.5 text-[12px] text-text-muted">
            <Icon name="cadenas" width={14} height={14} className="mt-0.5 shrink-0" />
            Si le lien a trop circulé, créez-en un nouveau pour la même catégorie : l&apos;ancien cesse de fonctionner. Le formulaire se ferme
            à la date limite de réponse.
          </p>
        </aside>
      </div>
    </>
  );
}
