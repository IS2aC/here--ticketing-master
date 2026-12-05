"""Limites de chaque offre (docs/here-offres-tarifs.md, docs/plan-offres-app.md).

Les mêmes chiffres sont affichés sur la landing (web/frontend/src/lib/offres.ts) : modifier les deux ensemble.
Le choix de l'offre d'un nouvel événement est dans choose_plan.
"""

from dataclasses import dataclass
from datetime import date, datetime

from fastapi import HTTPException, status
from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Event, EventCredit, EventPlan, Guest, User, UserRole


@dataclass(frozen=True)
class Limits:
    name: str  # nom affiché
    guests: int  # invités par événement
    ai_generations: (
        int | None
    )  # cartes générées par l'IA par événement ; None : sans limite
    reminder_dates: int  # dates de relance
    events_per_month: int | None = (
        None  # abonnement : événements créés par mois civil ; None : sans limite
    )


# Dates de relance : 5 au plus, plafond technique de la page Relances, même pour « illimitées ».
LIMITS: dict[EventPlan, Limits] = {
    EventPlan.gratuit: Limits("Gratuit", guests=25, ai_generations=0, reminder_dates=1),
    EventPlan.essentiel: Limits(
        "Essentiel", guests=100, ai_generations=3, reminder_dates=3
    ),
    EventPlan.premium: Limits(
        "Premium", guests=200, ai_generations=None, reminder_dates=5
    ),
    EventPlan.pro_starter: Limits(
        "Pro Starter",
        guests=300,
        ai_generations=None,
        reminder_dates=5,
        events_per_month=3,
    ),
    EventPlan.pro: Limits("Pro", guests=500, ai_generations=None, reminder_dates=5),
}


# Offre qui lève chaque limite, citée dans les messages de refus.
_MORE_GUESTS = {
    EventPlan.gratuit: "Passez à l'offre Essentiel (100 invités) ou Premium (200 invités).",
    EventPlan.essentiel: "Passez à l'offre Premium (200 invités).",
    EventPlan.premium: "Pour plus de 200 invités, choisissez l'offre Pro Starter (300 invités) ou Pro (500 et plus).",
    EventPlan.pro_starter: "Passez à l'offre Pro (500 invités et plus).",
    EventPlan.pro: "Au-delà, l'équipe Here! relève la limite sur devis : écrivez-nous dans « Une question ? ».",
}
_MORE_REMINDERS = {
    EventPlan.gratuit: "Passez à l'offre Essentiel (3 relances) ou Premium (5 relances).",
    EventPlan.essentiel: "Passez à l'offre Premium (5 relances).",
}
_MORE_AI = "Passez à l'offre Premium : cartes IA illimitées."


def _refused(code: str, message: str) -> HTTPException:
    return HTTPException(
        status.HTTP_409_CONFLICT, detail={"code": code, "message": message}
    )


def guest_limit(event: Event) -> int:
    return event.guest_limit_override or LIMITS[event.plan].guests


def usage(event: Event, listed: int) -> dict:
    """Consommation de l'offre de l'événement (PlanUsage), avec `listed` invités dans la liste."""
    limits = LIMITS[event.plan]
    return {
        "name": limits.name,
        "guests": listed + event.removed_invited,
        "guest_limit": guest_limit(event),
        "ai_generations": event.ai_generations,
        "ai_limit": limits.ai_generations,
        "reminder_dates_limit": limits.reminder_dates,
    }


async def counted_guests(db: AsyncSession, event: Event) -> int:
    """Invités comptés dans la limite : ceux de la liste, plus ceux retirés après l'envoi de leur invitation."""
    listed = (
        await db.scalar(select(func.count()).where(Guest.event_id == event.id)) or 0
    )
    return listed + event.removed_invited


async def ensure_guest_room(db: AsyncSession, event: Event, adding: int) -> None:
    """Refuse d'ajouter `adding` invités au-delà de la limite de l'offre. Verrouille l'événement jusqu'à la fin
    de la transaction, pour que deux ajouts simultanés ne dépassent pas la limite ensemble."""
    await db.execute(select(Event.id).where(Event.id == event.id).with_for_update())
    count = await counted_guests(db, event)
    limit = guest_limit(event)
    if count + adding <= limit:
        return
    room = max(limit - count, 0)
    left = (
        "la liste est complète"
        if room == 0
        else f"il reste {room} place{'s' if room > 1 else ''}"
    )
    tried = f" et cette liste en contient {adding}" if adding > 1 else ""
    raise _refused(
        "guest_limit",
        f"Votre offre {LIMITS[event.plan].name} permet {limit} invités par événement : "
        f"{left}{tried}. {_MORE_GUESTS[event.plan]}",
    )


def reminder_dates_limit(plan: EventPlan) -> int:
    return LIMITS[plan].reminder_dates


def ensure_reminder_dates(event: Event, count: int) -> None:
    limit = reminder_dates_limit(event.plan)
    if count <= limit:
        return
    more = _MORE_REMINDERS.get(event.plan, "")
    raise HTTPException(
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        detail={
            "code": "reminder_limit",
            "message": (
                f"Votre offre {LIMITS[event.plan].name} permet {limit} date{'s' if limit > 1 else ''} "
                f"de relance. {more}"
            ).strip(),
        },
    )


async def use_ai_generation(db: AsyncSession, event: Event) -> None:
    """Compte une génération de carte par l'IA, ou la refuse si l'offre n'en a plus. Le compteur est relevé
    dans la même requête que le contrôle : deux générations simultanées ne dépassent pas la limite."""
    allowed = LIMITS[event.plan].ai_generations
    name = LIMITS[event.plan].name
    if allowed == 0:
        raise _refused(
            "ai_not_included",
            f"L'offre {name} propose les modèles de cartes, sans création par l'IA. "
            "Passez à l'offre Essentiel (3 cartes IA) ou Premium (illimitées).",
        )
    query = update(Event).where(Event.id == event.id)
    if allowed is not None:
        query = query.where(Event.ai_generations < allowed)
    used = await db.scalar(
        query.values(ai_generations=Event.ai_generations + 1).returning(
            Event.ai_generations
        )
    )
    if used is None:
        raise _refused(
            "ai_limit",
            f"Vous avez utilisé les {allowed} cartes IA de l'offre {name}. {_MORE_AI}",
        )


def active_subscription(user: User, now: datetime) -> EventPlan | None:
    # Comptes de l'équipe Here! (démos, tests) : Pro, sans abonnement à gérer.
    if user.role == UserRole.admin:
        return EventPlan.pro
    if (
        user.subscription_plan
        and user.subscription_until
        and user.subscription_until > now
    ):
        return user.subscription_plan
    return None


class NoPlanAvailable(Exception):
    """Le compte ne peut pas créer d'événement : ni abonnement actif (ou son quota du mois est atteint),
    ni crédit, ni événement gratuit. Le message, s'il y en a un, remplace celui par défaut."""


async def choose_plan(
    db: AsyncSession, user: User, now: datetime
) -> tuple[EventPlan, EventCredit | None]:
    """Offre d'un nouvel événement, dans cet ordre : abonnement pro actif, crédit disponible (Premium d'abord),
    événement gratuit du compte s'il n'a pas encore servi. Le crédit renvoyé est à marquer utilisé."""
    subscription = active_subscription(user, now)
    if subscription:
        per_month = LIMITS[subscription].events_per_month
        if per_month is None or _month_events(user, now) < per_month:
            return subscription, None
        # Quota du mois atteint : un crédit ou l'événement gratuit peuvent encore servir.
    credit = await db.scalar(
        select(EventCredit)
        .where(EventCredit.user_id == user.id, EventCredit.used_at.is_(None))
        .order_by(
            (EventCredit.plan == EventPlan.premium).desc(), EventCredit.created_at
        )
        .limit(1)
        .with_for_update(skip_locked=True)
    )
    if credit:
        return credit.plan, credit
    if user.free_event_at is None:
        return EventPlan.gratuit, None
    if subscription:
        raise NoPlanAvailable(
            f"Vous avez créé les {LIMITS[subscription].events_per_month} événements de ce mois "
            f"avec l'offre {LIMITS[subscription].name}. Passez à l'offre Pro (événements illimités), "
            "ou attendez le mois prochain."
        )
    raise NoPlanAvailable


def _month(now: datetime) -> date:
    return now.date().replace(day=1)


def _month_events(user: User, now: datetime) -> int:
    return user.month_events if user.month_events_since == _month(now) else 0


def count_subscription_event(user: User, now: datetime) -> None:
    """Compte un événement créé avec l'abonnement, pour le quota mensuel (un événement supprimé reste compté)."""
    user.month_events = _month_events(user, now) + 1
    user.month_events_since = _month(now)
