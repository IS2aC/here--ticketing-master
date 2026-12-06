"""Offres : choix de l'offre à la création d'un événement (docs/plan-offres-app.md, étape 1)."""

import uuid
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


# --- Étape 2 : quotas -------------------------------------------------------------------------


def _event(
    client: TestClient, headers: dict[str, str], plan: str | None = None, **sql: object
) -> str:
    """Événement avec une catégorie « VIP » ; `plan` et les colonnes données sont réglés en base."""
    body = {**BODY, "categories": ["VIP"]}
    created = client.post("/v1/events", json=body, headers=headers)
    assert created.status_code == 201, created.text
    event_id = created.json()["id"]
    values = {**({"plan": plan} if plan else {}), **sql}
    for column, value in values.items():
        cast = "::event_plan" if column == "plan" else ""
        run_sql(
            f"UPDATE events SET {column} = $2{cast} WHERE id = $1::uuid",
            event_id,
            value,
        )
    return event_id


def _vip(client: TestClient, headers: dict[str, str], event_id: str) -> str:
    from tests.test_guests_manual import categories

    return categories(client, headers, event_id)["VIP"]


def _add(client: TestClient, headers: dict[str, str], event_id: str, cat: str, n: int):
    return client.post(
        f"/v1/events/{event_id}/guests",
        json={
            "last_name": "Invité",
            "first_names": f"N{n}",
            "phone": f"07 07 00 00 {n:02d}",
            "category_id": cat,
        },
        headers=headers,
    )


def test_guest_limit_manual_and_import(
    client: TestClient, organizer: dict[str, str]
) -> None:
    from tests.test_imports import FILE, upload

    event_id = _event(client, organizer, "essentiel", guest_limit_override=2)
    cat = _vip(client, organizer, event_id)
    assert _add(client, organizer, event_id, cat, 1).status_code == 201
    # Import de plusieurs invités alors qu'il reste 1 place : refusé en entier.
    preview = upload(client, organizer, event_id, FILE).json()
    refused = client.post(
        f"/v1/events/{event_id}/imports/{preview['id']}/confirm", headers=organizer
    )
    assert refused.status_code == 409
    detail = refused.json()["detail"]
    assert detail["code"] == "guest_limit"
    assert "il reste 1 place" in detail["message"] and "Premium" in detail["message"]
    guests = client.get(f"/v1/events/{event_id}/guests", headers=organizer).json()
    assert len(guests if isinstance(guests, list) else guests["guests"]) == 1

    assert _add(client, organizer, event_id, cat, 2).status_code == 201
    full = _add(client, organizer, event_id, cat, 3)
    assert full.status_code == 409
    assert "la liste est complète" in full.json()["detail"]["message"]


def test_free_plan_allows_25_guests(
    client: TestClient, free_organizer: tuple[str, dict[str, str]]
) -> None:
    _, headers = free_organizer
    event_id = _event(client, headers)
    cat = _vip(client, headers, event_id)
    for n in range(25):
        assert _add(client, headers, event_id, cat, n).status_code == 201
    refused = _add(client, headers, event_id, cat, 25)
    assert refused.status_code == 409
    assert "Gratuit permet 25 invités" in refused.json()["detail"]["message"]


def test_guest_limit_on_registration_approval(
    client: TestClient, organizer: dict[str, str]
) -> None:
    from tests.test_registration import new_link, register, requests_of

    event_id = _event(client, organizer, guest_limit_override=1)
    link = new_link(client, organizer, event_id, "VIP")
    assert register(client, link["token"]).status_code == 202
    assert (
        _add(
            client, organizer, event_id, _vip(client, organizer, event_id), 1
        ).status_code
        == 201
    )
    (req,) = requests_of(client, organizer, event_id)
    refused = client.post(
        f"/v1/registration-requests/{req['id']}/approve", headers=organizer
    )
    assert refused.status_code == 409
    assert refused.json()["detail"]["code"] == "guest_limit"


def test_reminder_dates_limit(
    client: TestClient, free_organizer: tuple[str, dict[str, str]]
) -> None:
    _, headers = free_organizer
    event_id = _event(client, headers)
    url = f"/v1/events/{event_id}/whatsapp"
    assert client.get(url, headers=headers).json()["max_reminder_dates"] == 1
    today = datetime.now(UTC).date()
    days = [str(today + timedelta(days=d)) for d in (10, 20)]
    refused = client.patch(url, json={"reminder_dates": days}, headers=headers)
    assert refused.status_code == 422
    assert refused.json()["detail"]["code"] == "reminder_limit"
    assert (
        client.patch(
            url, json={"reminder_dates": days[:1]}, headers=headers
        ).status_code
        == 200
    )

    run_sql("UPDATE events SET plan = 'essentiel' WHERE id = $1::uuid", event_id)
    assert client.get(url, headers=headers).json()["max_reminder_dates"] == 3


def test_default_reminder_calendar_follows_plan() -> None:
    from app.messaging import reminder_dates
    from app.models import EventPlan

    starts = datetime(2027, 3, 20, 10, tzinfo=UTC)
    with pytest.MonkeyPatch.context() as patch:
        from app import config

        settings = config.get_settings().model_copy(
            update={"whatsapp_reminder_days_before": "14, 7, 2"}
        )
        patch.setattr(config, "_current", settings)
        assert len(reminder_dates(starts, None, EventPlan.premium)) == 3
        # Gratuit : une seule relance, la plus proche de l'événement.
        assert reminder_dates(starts, None, EventPlan.gratuit) == [
            datetime(2027, 3, 18).date()
        ]


def test_ai_generations(client: TestClient, organizer: dict[str, str]) -> None:
    def generate(event_id: str):
        return client.post(
            f"/v1/events/{event_id}/card/ai-generations", headers=organizer
        )

    free = _event(client, organizer, "gratuit")
    refused = generate(free)
    assert refused.status_code == 409
    assert refused.json()["detail"]["code"] == "ai_not_included"

    essentiel = _event(client, organizer, "essentiel")
    assert [generate(essentiel).status_code for _ in range(3)] == [204] * 3
    used_up = generate(essentiel)
    assert used_up.status_code == 409
    assert used_up.json()["detail"]["code"] == "ai_limit"

    premium = _event(client, organizer, "premium")
    assert [generate(premium).status_code for _ in range(5)] == [204] * 5


def test_studio_job_counts_as_ai_generation(
    client: TestClient, organizer: dict[str, str]
) -> None:
    from tests.test_card_studio import create

    free = _event(client, organizer, "gratuit")
    refused = create(client, organizer, free)
    assert refused.status_code == 409
    assert refused.json()["detail"]["code"] == "ai_not_included"


def test_pro_starter_three_events_per_month(
    client: TestClient, free_organizer: tuple[str, dict[str, str]]
) -> None:
    phone, headers = free_organizer
    run_sql(
        "UPDATE users SET subscription_plan = 'pro_starter', free_event_at = now(), "
        "subscription_until = now() + interval '1 month' WHERE phone = $1",
        phone,
    )
    created = [_create(client, headers) for _ in range(3)]
    assert [c.json()["plan"] for c in created] == ["pro_starter"] * 3
    fourth = _create(client, headers)
    assert fourth.status_code == 409
    assert "3 événements de ce mois" in fourth.json()["detail"]["message"]

    # Un événement supprimé reste compté.
    client.delete(f"/v1/events/{created[0].json()['id']}", headers=headers)
    assert _create(client, headers).status_code == 409

    # Un crédit acheté sert encore une fois le quota atteint.
    _grant(phone, "essentiel")
    assert _create(client, headers).json()["plan"] == "essentiel"

    # Nouveau mois : le compteur repart.
    run_sql(
        "UPDATE users SET month_events_since = date '2000-01-01' WHERE phone = $1",
        phone,
    )
    assert _create(client, headers).json()["plan"] == "pro_starter"


def test_admin_account_is_pro(
    client: TestClient, free_organizer: tuple[str, dict[str, str]]
) -> None:
    """Les comptes de l'équipe Here! créent sans limite, en Pro."""
    phone, headers = free_organizer
    run_sql("UPDATE users SET role = 'admin' WHERE phone = $1", phone)
    assert [_create(client, headers).json()["plan"] for _ in range(3)] == ["pro"] * 3


# --- Étape 3 : ce que voit l'organisateur -------------------------------------------------------


def test_usage_and_removed_invited_guests(
    client: TestClient, organizer: dict[str, str]
) -> None:
    from tests.test_guest_response import invited, sql

    event_id, guests = invited(client, organizer)  # liste importée, cartes préparées
    run_sql("UPDATE events SET plan = 'essentiel' WHERE id = $1::uuid", event_id)
    usage = client.get(f"/v1/events/{event_id}", headers=organizer).json()["usage"]
    listed = len(guests)
    assert usage == {
        "name": "Essentiel",
        "guests": listed,
        "guest_limit": 100,
        "ai_generations": 0,
        "ai_limit": 3,
        "reminder_dates_limit": 3,
    }

    sent, queued = list(guests.values())[:2]
    for guest, status in ((sent, "sent"), (queued, "scheduled")):
        sql(
            "INSERT INTO messages (guest_id, kind, status) VALUES ($1::uuid, 'invitation', $2::message_status)",
            guest["id"],
            status,
        )
    for guest in (sent, queued):
        assert (
            client.delete(f"/v1/guests/{guest['id']}", headers=organizer).status_code
            == 204
        )
    # L'invité dont l'invitation est partie reste compté ; celui dont elle était en file ne l'est plus.
    usage = client.get(f"/v1/events/{event_id}", headers=organizer).json()["usage"]
    assert usage["guests"] == listed - 1


def test_next_plan(
    client: TestClient, free_organizer: tuple[str, dict[str, str]]
) -> None:
    phone, headers = free_organizer

    def next_plan() -> dict:
        response = client.get("/v1/events/next-plan", headers=headers)
        assert response.status_code == 200, response.text
        return response.json()

    assert next_plan() == {
        "plan": "gratuit",
        "source": "free",
        "message": None,
        "credits": {},
        "subscription_until": None,
    }
    _create(client, headers)
    blocked = next_plan()
    assert blocked["plan"] is None and "gratuit est déjà utilisé" in blocked["message"]

    _grant(phone, "premium")
    _grant(phone, "premium")
    assert next_plan()["credits"] == {"premium": 2}
    assert (next_plan()["plan"], next_plan()["source"]) == ("premium", "credit")
    # Rien n'est consommé : les deux crédits servent encore.
    assert [_create(client, headers).json()["plan"] for _ in range(2)] == [
        "premium"
    ] * 2

    run_sql(
        "UPDATE users SET subscription_plan = 'pro', subscription_until = now() + interval '1 month' "
        "WHERE phone = $1",
        phone,
    )
    plan = next_plan()
    assert (plan["plan"], plan["source"]) == ("pro", "subscription")
    assert plan["subscription_until"] is not None


def test_upgrade_request_goes_to_team(
    client: TestClient, free_organizer: tuple[str, dict[str, str]]
) -> None:
    _, headers = free_organizer
    event = _create(client, headers).json()

    def ask(**body: object):
        return client.post("/v1/support/upgrade", json=body, headers=headers)

    first = ask(plan="premium", event_id=event["id"])
    assert first.status_code == 200, first.text
    conv = first.json()
    assert conv["status"] == "waiting"
    organizer_text, team_text = (m["body"] for m in conv["messages"])
    assert organizer_text == (
        "Je souhaite passer mon événement « Anniversaire » (offre Gratuit) à l'offre Premium."
    )
    assert "Mobile Money" in team_text

    # Même discussion : la demande suivante s'y ajoute.
    second = ask(plan="pro_starter").json()
    assert second["id"] == conv["id"]
    assert (
        second["messages"][-2]["body"] == "Je souhaite m'abonner à l'offre Pro Starter."
    )
    assert (
        ask(plan="essentiel").json()["messages"][-2]["body"]
        == "Je souhaite acheter un événement Essentiel."
    )

    assert ask(plan="gratuit").status_code == 422
    assert ask(plan="premium", event_id=str(uuid.uuid4())).status_code == 404


# --- Étape 4 : portail admin ----------------------------------------------------------------------


def test_admin_activates_offers(
    client: TestClient,
    organizer: dict[str, str],
    free_organizer: tuple[str, dict[str, str]],
) -> None:
    from tests.test_admin import make_admin

    admin = organizer
    make_admin(client, admin)
    _, headers = free_organizer
    user_id = client.get("/v1/me", headers=headers).json()["id"]
    url = f"/v1/admin/users/{user_id}"

    # Réservé à l'équipe.
    assert (
        client.post(
            f"{url}/credits", json={"plan": "premium"}, headers=headers
        ).status_code
        == 403
    )

    free = _create(client, headers).json()
    detail = client.get(url, headers=admin).json()
    assert detail["free_event_at"] is not None
    assert detail["credits"] == [] and detail["plan_history"] == []
    (row,) = detail["event_list"]
    assert (row["plan"], row["guest_limit"], row["guest_limit_override"]) == (
        "gratuit",
        25,
        None,
    )

    # Événement acheté : ajouté, retiré par erreur, ajouté à nouveau, puis utilisé.
    added = client.post(
        f"{url}/credits", json={"plan": "premium", "note": "OM 123"}, headers=admin
    )
    assert added.status_code == 201, added.text
    (credit,) = added.json()["credits"]
    assert (
        client.delete(f"/v1/admin/credits/{credit['id']}", headers=admin).json()[
            "credits"
        ]
        == []
    )
    assert (
        client.post(
            f"{url}/credits", json={"plan": "gratuit"}, headers=admin
        ).status_code
        == 422
    )
    client.post(f"{url}/credits", json={"plan": "essentiel"}, headers=admin)
    used = _create(client, headers).json()
    assert used["plan"] == "essentiel"
    assert client.get(url, headers=admin).json()["credits"] == []

    # Passage à une offre supérieure et devis : la limite suit.
    changed = client.patch(
        f"/v1/admin/events/{free['id']}/plan",
        json={"plan": "pro", "guest_limit_override": 800, "note": "Devis 12"},
        headers=admin,
    )
    assert changed.status_code == 200, changed.text
    assert (
        client.get(f"/v1/events/{free['id']}", headers=headers).json()["usage"][
            "guest_limit"
        ]
        == 800
    )
    back = client.patch(
        f"/v1/admin/events/{free['id']}/plan",
        json={"guest_limit_override": None},
        headers=admin,
    ).json()
    row = next(e for e in back["event_list"] if e["id"] == free["id"])
    assert (row["plan"], row["guest_limit"]) == ("pro", 500)

    # Abonnement : activé jusqu'à une date (dernier jour inclus), puis arrêté.
    until = (datetime.now(UTC) + timedelta(days=30)).date()
    past = client.put(
        f"{url}/subscription",
        json={"plan": "pro_starter", "until": "2020-01-01"},
        headers=admin,
    )
    assert past.status_code == 422
    sub = client.put(
        f"{url}/subscription",
        json={"plan": "pro_starter", "until": str(until)},
        headers=admin,
    ).json()
    assert sub["subscription_plan"] == "pro_starter"
    assert sub["subscription_until"].startswith(str(until + timedelta(days=1)))
    assert _create(client, headers).json()["plan"] == "pro_starter"
    stopped = client.put(
        f"{url}/subscription", json={"plan": None}, headers=admin
    ).json()
    assert stopped["subscription_plan"] is None
    assert _create(client, headers).status_code == 409

    # Historique, du plus récent au plus ancien, avec l'auteur et la note.
    history = [(h["summary"], h["note"]) for h in stopped["plan_history"]]
    assert history == [
        ("Abonnement arrêté", None),
        (f"Abonnement Pro Starter jusqu'au {until:%d/%m/%Y}", None),
        ("« Anniversaire » : limite d'invités de l'offre", None),
        (
            "« Anniversaire » : offre Gratuit → Pro, limite d'invités 800 (devis)",
            "Devis 12",
        ),
        ("Événement Essentiel ajouté", None),
        ("Événement Premium retiré", None),
        ("Événement Premium ajouté", "OM 123"),
    ]
    assert stopped["plan_history"][0]["staff_name"] == "Test Organisateur"
