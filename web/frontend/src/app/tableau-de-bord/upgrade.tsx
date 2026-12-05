"use client";

import { useState, useTransition } from "react";
import { fcfa, offreDe, type PlanId } from "@/lib/offres";
import { SUPPORT_OPENED } from "@/lib/support";
import { requestUpgrade } from "./support-actions";

// « Passer à… » / « Acheter un événement » : envoie une demande toute rédigée à l'équipe Here! et ouvre
// « Une question ? » dessus. L'équipe envoie les informations de paiement, puis active l'offre (portail admin).

export function UpgradeButtons({
  plans,
  eventId = null,
  className = "",
}: {
  plans: PlanId[];
  /** Passer cet événement à l'offre ; sans : acheter un événement ou s'abonner. */
  eventId?: string | null;
  className?: string;
}) {
  const [pending, startTransition] = useTransition();
  const [chosen, setChosen] = useState<PlanId | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!plans.length) return null;

  const ask = (plan: PlanId) => {
    setChosen(plan);
    setError(null);
    startTransition(async () => {
      const result = await requestUpgrade(plan, eventId);
      if (result.conversation) window.dispatchEvent(new CustomEvent(SUPPORT_OPENED, { detail: result.conversation }));
      setError(result.message ?? null);
      setChosen(null);
    });
  };

  return (
    <div className={`grid gap-2 ${className}`}>
      <div className="flex flex-wrap gap-2">
        {plans.map((plan, index) => {
          const offre = offreDe(plan);
          const label = eventId ? `Passer à ${offre.nom}` : plan.startsWith("pro") ? `S'abonner à ${offre.nom}` : `Acheter un événement ${offre.nom}`;
          return (
            <button
              key={plan}
              type="button"
              disabled={pending}
              onClick={() => ask(plan)}
              className={`inline-flex min-h-10 w-full items-center justify-between gap-3 rounded-full px-4 py-2 text-left sm:w-auto sm:justify-start font-heading text-[14px] font-semibold transition-colors disabled:opacity-60 ${
                index === plans.length - 1
                  ? "bg-inverse text-on-inverse hover:bg-[color-mix(in_srgb,var(--color-inverse)_82%,var(--color-background))]"
                  : "shadow-[inset_0_0_0_1px_var(--color-border)] hover:bg-surface"
              }`}
            >
              {chosen === plan ? "Envoi de la demande…" : label}
              <span className="font-data text-[12px] font-medium whitespace-nowrap opacity-70 tabular-nums">
                {fcfa(offre.prix)}
                {offre.periode === "par mois" ? " / mois" : ""}
              </span>
            </button>
          );
        })}
      </div>
      {error ? (
        <p role="alert" className="text-[13px] text-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
