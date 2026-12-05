import { Icon } from "@/components/icons";
import { formatShortDate, type NextPlan } from "@/lib/events";
import { offreDe } from "@/lib/offres";
import { UpgradeButtons } from "../../upgrade";

// Avant le formulaire : l'offre que prendra l'événement (abonnement, événement acheté ou gratuit),
// ou pourquoi la création est bloquée, avec les offres à demander (docs/plan-offres-app.md, étape 3).

export function PlanNotice({ next }: { next: NextPlan }) {
  if (!next.plan) {
    return (
      <section className="grid max-w-3xl gap-4 rounded-lg bg-background p-5 shadow-sm sm:p-6" aria-labelledby="plan-blocked-title">
        <div className="flex items-start gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-status-pending/10 text-status-pending">
            <Icon name="alerte" width={18} height={18} />
          </span>
          <div>
            <h2 id="plan-blocked-title" className="font-heading text-[16px] font-semibold">
              Choisissez une offre pour ce nouvel événement
            </h2>
            <p className="mt-1 text-[14px] text-text-muted">{next.message}</p>
          </div>
        </div>
        <div className="grid gap-3 border-t border-border pt-4">
          <p className="text-[13px] font-medium text-text-muted">Pour un événement</p>
          <UpgradeButtons plans={["essentiel", "premium"]} />
          <p className="text-[13px] font-medium text-text-muted">Pour les professionnels, chaque mois</p>
          <UpgradeButtons plans={["pro_starter", "pro"]} />
          <p className="text-[13px] text-text-muted">
            Votre demande arrive à l&apos;équipe Here!, qui vous envoie le paiement Mobile Money et active l&apos;offre dès réception.
          </p>
        </div>
      </section>
    );
  }

  const offre = offreDe(next.plan);
  const left = next.credits[next.plan] ?? 0;
  const detail =
    next.source === "free"
      ? "C'est votre événement gratuit : 25 invités, modèles de cartes et 1 relance."
      : next.source === "credit"
        ? `Vous avez acheté ${left > 1 ? `${left} événements ${offre.nom}` : `un événement ${offre.nom}`} : celui-ci en utilise un.`
        : next.subscription_until
          ? `Inclus dans votre abonnement, jusqu'au ${formatShortDate(next.subscription_until)}.`
          : "Inclus dans votre abonnement.";
  return (
    <p className="flex max-w-3xl items-start gap-2.5 rounded-lg bg-background px-4 py-3 text-[14px] shadow-sm">
      <Icon name="valide" width={18} height={18} className="mt-0.5 shrink-0 text-status-confirmed" />
      <span>
        <span className="font-semibold">Offre {offre.nom}</span>
        <span className="text-text-muted"> · {detail}</span>
      </span>
    </p>
  );
}
