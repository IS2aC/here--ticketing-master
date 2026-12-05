import { Icon } from "@/components/icons";
import type { EventOut } from "@/lib/events";
import { upgradesFor } from "@/lib/offres";
import { UpgradeButtons } from "../../upgrade";

// Offre de l'événement et ce qui est consommé (docs/plan-offres-app.md, étape 3). Les limites viennent de
// l'API (app/plans.py) : l'organisateur les voit avant d'être bloqué.

const SUBSCRIPTION = new Set<EventOut["plan"]>(["pro_starter", "pro"]);

export function PlanCard({ event }: { event: EventOut }) {
  const u = event.usage;
  const upgrades = upgradesFor(event.plan);
  return (
    <section className="grid gap-4 rounded-lg bg-background p-5 shadow-sm" aria-labelledby="plan-card-title">
      <div>
        <h2 id="plan-card-title" className="font-heading text-[16px] font-semibold">
          Offre {u.name}
        </h2>
        <p className="mt-0.5 text-[13px] text-text-muted">
          {SUBSCRIPTION.has(event.plan) ? "Incluse dans votre abonnement" : event.plan === "gratuit" ? "Pour découvrir Here!" : "Achetée pour cet événement"}
        </p>
      </div>

      <dl className="grid gap-3.5 text-[14px]">
        <Meter label="Invités" used={u.guests} limit={u.guest_limit} />
        {u.ai_limit === 0 ? (
          <Line label="Cartes IA" value="Modèles seulement" />
        ) : u.ai_limit === null ? (
          <Line label="Cartes IA" value="Illimitées" />
        ) : (
          <Meter label="Cartes IA" used={u.ai_generations} limit={u.ai_limit} />
        )}
        <Line label="Relances" value={`${u.reminder_dates_limit} date${u.reminder_dates_limit > 1 ? "s" : ""} au plus`} />
      </dl>

      {upgrades.length ? (
        <div className="grid gap-2 border-t border-border pt-4">
          <p className="text-[13px] text-text-muted">
            Plus d&apos;invités, de cartes IA ou de relances : l&apos;équipe Here! vous envoie le paiement Mobile Money et active l&apos;offre dès réception.
          </p>
          <UpgradeButtons plans={upgrades} eventId={event.id} />
        </div>
      ) : u.guests >= u.guest_limit * 0.8 ? (
        <p className="border-t border-border pt-4 text-[13px] text-text-muted">
          Besoin de plus de {u.guest_limit.toLocaleString("fr-FR")} invités ? Écrivez-nous dans « Une question ? ».
        </p>
      ) : null}
    </section>
  );
}

function Meter({ label, used, limit }: { label: string; used: number; limit: number }) {
  const ratio = Math.min(used / limit, 1);
  const tone = ratio >= 1 ? "bg-error" : ratio >= 0.8 ? "bg-status-pending" : "bg-status-confirmed";
  return (
    <div className="grid gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <dt className="text-text-muted">{label}</dt>
        <dd className="font-data font-semibold tabular-nums">
          {used.toLocaleString("fr-FR")} <span className="font-normal text-text-muted">/ {limit.toLocaleString("fr-FR")}</span>
        </dd>
      </div>
      <div
        className="h-1.5 overflow-hidden rounded-full bg-surface"
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={limit}
        aria-valuenow={used}
      >
        <div className={`h-full rounded-full ${tone}`} style={{ width: `${ratio * 100}%` }} />
      </div>
      {ratio >= 1 ? (
        <p className="flex items-center gap-1 text-[12px] font-semibold text-error">
          <Icon name="alerte" width={13} height={13} />
          Limite atteinte
        </p>
      ) : null}
    </div>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-text-muted">{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  );
}
