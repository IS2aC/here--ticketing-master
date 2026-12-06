"use client";

import { useActionState, useId } from "react";
import type { AdminUserDetail } from "@/lib/admin";
import { offreDe, type PlanId } from "@/lib/offres";
import { addCredit, removeCredit, setEventPlan, setSubscription, type PlanFormState } from "../../actions";
import { CARD } from "../../styles";

// Offres du compte (docs/plan-offres-app.md, étape 4). L'organisateur fait sa demande dans « Une question ? » ;
// l'équipe encaisse le paiement Mobile Money, puis l'active ici. Chaque changement est inscrit dans l'historique.

const day = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" });
const moment = new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Abidjan", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

const INPUT =
  "h-10 min-w-0 rounded-xl bg-background px-3 text-[14px] shadow-[inset_0_0_0_1px_var(--color-border)] outline-none focus:shadow-[inset_0_0_0_2px_var(--color-primary)]";
const DARK = "inline-flex h-10 items-center rounded-full bg-ink px-4 font-heading text-[14px] font-semibold whitespace-nowrap text-white hover:bg-ink-700 disabled:opacity-60";
const LIGHT =
  "inline-flex h-10 items-center rounded-full px-4 font-heading text-[14px] font-semibold whitespace-nowrap shadow-[inset_0_0_0_1px_var(--color-border)] hover:bg-surface disabled:opacity-60";
const PLANS: PlanId[] = ["gratuit", "essentiel", "premium", "pro_starter", "pro"];

/** Dernier jour inclus d'un abonnement (l'API garde le lendemain à 0 h UTC). */
function lastDay(until: string): Date {
  return new Date(new Date(until).getTime() - 86_400_000);
}

function Feedback({ state, saved }: { state: PlanFormState; saved: string }) {
  if (state.message)
    return (
      <p role="alert" className="text-[13px] text-error">
        {state.message}
      </p>
    );
  return state.saved ? (
    <p role="status" className="text-[13px] font-semibold text-status-confirmed">
      {saved}
    </p>
  ) : null;
}

export function Offres({ user }: { user: AdminUserDetail }) {
  return (
    <section className={`${CARD} grid gap-6 p-6`} aria-labelledby="offres-title">
      <div>
        <h2 id="offres-title" className="font-heading text-[15px] font-semibold">
          Offres
        </h2>
        <p className="mt-1 text-[13px] text-text-muted">
          À activer une fois le paiement Mobile Money reçu. Notez sa référence : elle reste dans l&apos;historique.
        </p>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Subscription user={user} />
        <Credits user={user} />
      </div>
      <EventPlans user={user} />
      <History user={user} />
    </section>
  );
}

function Subscription({ user }: { user: AdminUserDetail }) {
  const [state, action, pending] = useActionState(setSubscription.bind(null, user.id), {});
  const id = useId();
  const active = user.subscription_plan && user.subscription_until && new Date(user.subscription_until) > new Date();
  return (
    <form action={action} className="grid content-start gap-3 rounded-xl border border-border/60 p-4">
      <h3 className="text-[14px] font-semibold">Abonnement professionnel</h3>
      <p className="text-[13px] text-text-muted">
        {active
          ? `${offreDe(user.subscription_plan!).nom} jusqu'au ${day.format(lastDay(user.subscription_until!))} inclus.`
          : user.subscription_plan && user.subscription_until
            ? `${offreDe(user.subscription_plan).nom} terminé le ${day.format(lastDay(user.subscription_until))}.`
            : "Aucun abonnement."}
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="grid gap-1 text-[12px] text-text-muted" htmlFor={`${id}plan`}>
          Offre
          <select id={`${id}plan`} name="plan" defaultValue={user.subscription_plan ?? "pro_starter"} className={INPUT}>
            <option value="pro_starter">Pro Starter · 3 par mois</option>
            <option value="pro">Pro · illimité</option>
          </select>
        </label>
        <label className="grid gap-1 text-[12px] text-text-muted" htmlFor={`${id}until`}>
          Dernier jour inclus
          <input id={`${id}until`} type="date" name="until" className={`${INPUT} font-data`} />
        </label>
      </div>
      <input name="note" maxLength={300} placeholder="Référence du paiement (facultatif)" aria-label="Référence du paiement" className={INPUT} />
      <div className="flex flex-wrap gap-2">
        <button type="submit" name="intent" value="save" disabled={pending} className={DARK}>
          {active ? "Prolonger ou changer" : "Activer l'abonnement"}
        </button>
        {active ? (
          <button type="submit" name="intent" value="stop" disabled={pending} className={LIGHT}>
            Arrêter l&apos;abonnement
          </button>
        ) : null}
      </div>
      <Feedback state={state} saved="Abonnement enregistré." />
    </form>
  );
}

function Credits({ user }: { user: AdminUserDetail }) {
  const [state, action, pending] = useActionState(addCredit.bind(null, user.id), {});
  const id = useId();
  return (
    <div className="grid content-start gap-3 rounded-xl border border-border/60 p-4">
      <h3 className="text-[14px] font-semibold">Événements achetés</h3>
      <p className="text-[13px] text-text-muted">
        Chacun sert à créer un nouvel événement avec son offre.{" "}
        {user.free_event_at ? `Événement gratuit utilisé le ${day.format(new Date(user.free_event_at))}.` : "Événement gratuit encore disponible."}
      </p>
      {user.credits.length ? (
        <ul className="divide-y divide-border/60 text-[13px]">
          {user.credits.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-3 py-2">
              <span className="min-w-0">
                <span className="font-semibold">{offreDe(c.plan).nom}</span>
                <span className="text-text-muted">
                  {" "}
                  · ajouté le {day.format(new Date(c.created_at))}
                  {c.note ? ` · ${c.note}` : ""}
                </span>
              </span>
              <form action={removeCredit.bind(null, user.id, c.id)}>
                <button type="submit" className="text-[13px] font-semibold text-text-muted hover:text-error hover:underline">
                  Retirer
                </button>
              </form>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[13px] font-medium">Aucun événement acheté en attente.</p>
      )}
      <form action={action} className="grid gap-2">
        <div className="grid gap-2 sm:flex">
          <label htmlFor={`${id}plan`} className="sr-only">
            Offre
          </label>
          <select id={`${id}plan`} name="plan" defaultValue="premium" className={INPUT}>
            <option value="essentiel">Essentiel · 100 invités</option>
            <option value="premium">Premium · 200 invités</option>
          </select>
          <input name="note" maxLength={300} placeholder="Référence du paiement" aria-label="Référence du paiement" className={`${INPUT} flex-1`} />
        </div>
        <div>
          <button type="submit" disabled={pending} className={DARK}>
            Ajouter un événement
          </button>
        </div>
        <Feedback state={state} saved="Événement ajouté au compte." />
      </form>
    </div>
  );
}

function EventPlans({ user }: { user: AdminUserDetail }) {
  if (!user.event_list.length) return null;
  return (
    <div className="grid gap-3">
      <h3 className="text-[14px] font-semibold">Offre de chaque événement</h3>
      <p className="text-[13px] text-text-muted">
        Passage à une offre supérieure payée, ou limite d&apos;invités d&apos;un devis (vide : limite de l&apos;offre).
      </p>
      <ul className="grid gap-2">
        {user.event_list.map((e) => (
          <EventPlanRow key={e.id} userId={user.id} event={e} />
        ))}
      </ul>
    </div>
  );
}

function EventPlanRow({ userId, event }: { userId: string; event: AdminUserDetail["event_list"][number] }) {
  const [state, action, pending] = useActionState(setEventPlan.bind(null, userId, event.id), {});
  const id = useId();
  return (
    <li className="rounded-xl border border-border/60 p-3">
      <form action={action} className="grid gap-2 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
        <div className="min-w-0">
          <p className="truncate text-[14px] font-semibold" title={event.title}>
            {event.title}
          </p>
          <p className="font-data text-[12px] text-text-muted tabular-nums">
            {event.guests.toLocaleString("fr-FR")} / {event.guest_limit.toLocaleString("fr-FR")} invités
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor={`${id}plan`} className="sr-only">
            Offre de {event.title}
          </label>
          <select id={`${id}plan`} name="plan" defaultValue={event.plan} className={INPUT}>
            {PLANS.map((p) => (
              <option key={p} value={p}>
                {offreDe(p).nom}
              </option>
            ))}
          </select>
          <label htmlFor={`${id}limit`} className="sr-only">
            Limite d&apos;invités du devis
          </label>
          <input
            id={`${id}limit`}
            name="guest_limit_override"
            inputMode="numeric"
            defaultValue={event.guest_limit_override ?? ""}
            placeholder="Devis"
            className={`${INPUT} w-24 font-data`}
          />
          <input name="note" maxLength={300} placeholder="Référence" aria-label="Référence du paiement" className={`${INPUT} w-36`} />
          <button type="submit" disabled={pending} className={LIGHT}>
            Enregistrer
          </button>
        </div>
      </form>
      <div className="mt-1 empty:hidden">
        <Feedback state={state} saved="Offre de l'événement enregistrée." />
      </div>
    </li>
  );
}

function History({ user }: { user: AdminUserDetail }) {
  return (
    <div className="grid gap-2">
      <h3 className="text-[14px] font-semibold">Historique</h3>
      {user.plan_history.length ? (
        <ol className="divide-y divide-border/60 text-[13px]">
          {user.plan_history.map((h) => (
            <li key={h.id} className="grid gap-0.5 py-2 sm:grid-cols-[140px_1fr] sm:gap-4">
              <span className="font-data text-[12px] text-text-muted tabular-nums">{moment.format(new Date(h.created_at))}</span>
              <span>
                <span className="font-medium">{h.summary}</span>
                <span className="text-text-muted">
                  {h.staff_name ? ` · par ${h.staff_name}` : ""}
                  {h.note ? ` · ${h.note}` : ""}
                </span>
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-[13px] text-text-muted">Aucune offre activée par l&apos;équipe pour l&apos;instant.</p>
      )}
    </div>
  );
}
