"""Offres : choix de l'offre à la création d'un événement (docs/plan-offres-app.md, étape 1)."""

from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient

from tests.conftest import run_sql

pytestmark = pytest.mark.db

BODY = {
    "title": "Anniversaire",
    "type": "anniversaire",
    "starts_at": (datetime.now(UTC) + timedelta(days=30)).isoformat(),
}


def _create(client: TestClient, headers: dict[str, str]):
    return client.post("/v1/events", json=BODY, headers=headers)


def _grant(phone: str, plan: str) -> None:
    run_sql(
        "INSERT INTO event_credits (user_id, plan) SELECT id, $2::event_plan FROM users WHERE phone = $1",
        phone,
        plan,
    )


def test_first_event_is_free_then_blocked(
    client: TestClient, free_organizer: tuple[str, dict[str, str]]
) -> None:
    _, headers = free_organizer
    first = _create(client, headers)
    assert first.status_code == 201, first.text
    assert first.json()["plan"] == "gratuit"

    second = _create(client, headers)
    assert second.status_code == 409
    assert second.json()["detail"]["code"] == "plan_required"

    # Supprimer l'événement gratuit ne rend pas l'offre gratuite.
    assert (
        client.delete(f"/v1/events/{first.json()['id']}", headers=headers).status_code
        == 204
    )
    assert _create(client, headers).status_code == 409


def test_credits_premium_first_then_used(
    client: TestClient, free_organizer: tuple[str, dict[str, str]]
) -> None:
    phone, headers = free_organizer
    assert _create(client, headers).json()["plan"] == "gratuit"
    _grant(phone, "essentiel")
    _grant(phone, "premium")

    assert _create(client, headers).json()["plan"] == "premium"
    assert _create(client, headers).json()["plan"] == "essentiel"
    assert _create(client, headers).status_code == 409


def test_credit_before_free_event(
    client: TestClient, free_organizer: tuple[str, dict[str, str]]
) -> None:
    """Un crédit acheté sert avant l'événement gratuit, qui reste disponible ensuite."""
    phone, headers = free_organizer
    _grant(phone, "essentiel")
    assert _create(client, headers).json()["plan"] == "essentiel"
    assert _create(client, headers).json()["plan"] == "gratuit"


def test_subscription_active_and_expired(
    client: TestClient, free_organizer: tuple[str, dict[str, str]]
) -> None:
    phone, headers = free_organizer
    run_sql(
        "UPDATE users SET subscription_plan = 'pro', subscription_until = now() + interval '1 month' "
        "WHERE phone = $1",
        phone,
    )
    assert _create(client, headers).json()["plan"] == "pro"
    assert _create(client, headers).json()["plan"] == "pro"

    run_sql(
        "UPDATE users SET subscription_until = now() - interval '1 day' WHERE phone = $1",
        phone,
    )
    # Abonnement terminé : retour à l'événement gratuit, puis blocage.
    assert _create(client, headers).json()["plan"] == "gratuit"
    assert _create(client, headers).status_code == 409


def test_plan_in_event_list(
    client: TestClient, free_organizer: tuple[str, dict[str, str]]
) -> None:
    _, headers = free_organizer
    created = _create(client, headers).json()
    listed = client.get("/v1/events", headers=headers).json()
    assert [(e["id"], e["plan"]) for e in listed] == [(created["id"], "gratuit")]


def test_limits_match_landing() -> None:
    """Les plafonds de l'application sont ceux affichés sur la landing (web/frontend/src/lib/offres.ts)."""
    import re
    from pathlib import Path

    from app.models import EventPlan
    from app.plans import LIMITS

    offres = (
        Path(__file__).resolve().parents[2] / "frontend/src/lib/offres.ts"
    ).read_text()

    def row(label: str) -> list[str]:
        match = re.search(rf'ligne: "{label}",\s*valeurs: \[([^\]]*)\]', offres)
        assert match, label
        return re.findall(r'"([^"]*)"', match.group(1))

    order = list(EventPlan)
    guests = [int(re.match(r"\d+", v).group()) for v in row("Invités par événement")]
    assert guests == [LIMITS[p].guests for p in order]
    for plan, value in zip(order, row("Relances par message"), strict=True):
        if value.isdigit():
            assert int(value) == LIMITS[plan].reminder_dates, plan
