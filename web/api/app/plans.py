"""Limites de chaque offre (docs/here-offres-tarifs.md, docs/plan-offres-app.md).

Les mêmes chiffres sont affichés sur la landing (web/frontend/src/lib/offres.ts) : modifier les deux ensemble.
Le choix de l'offre d'un nouvel événement est dans choose_plan.
"""

from dataclasses import dataclass
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import EventCredit, EventPlan, User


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


def active_subscription(user: User, now: datetime) -> EventPlan | None:
    if (
        user.subscription_plan
        and user.subscription_until
        and user.subscription_until > now
    ):
        return user.subscription_plan
    return None


class NoPlanAvailable(Exception):
    """Le compte ne peut pas créer d'événement : ni abonnement actif, ni crédit, ni événement gratuit."""


async def choose_plan(
    db: AsyncSession, user: User, now: datetime
) -> tuple[EventPlan, EventCredit | None]:
    """Offre d'un nouvel événement, dans cet ordre : abonnement pro actif, crédit disponible (Premium d'abord),
    événement gratuit du compte s'il n'a pas encore servi. Le crédit renvoyé est à marquer utilisé."""
    subscription = active_subscription(user, now)
    if subscription:
        return subscription, None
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
    raise NoPlanAvailable
