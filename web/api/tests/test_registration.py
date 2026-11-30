"""Lien d'inscription : formulaire public, validation par l'organisateur, carte envoyée après validation."""

import asyncio
import uuid

import asyncpg
import pytest
from fastapi.testclient import TestClient

from app.routers import registration
from tests.conftest import TEST_DATABASE_URL
from tests.test_guest_response import invited, sql
from tests.test_guests_manual import categories
from tests.test_imports import new_event

pytestmark = pytest.mark.db


@pytest.fixture(autouse=True)
def _fresh_limit() -> None:
    registration._registration_calls.clear()


def new_link(
    client: TestClient, headers: dict[str, str], event_id: str, category: str
) -> dict:
    cat = categories(client, headers, event_id)[category]
    response = client.post(
        f"/v1/events/{event_id}/registration-links",
        json={"category_id": cat},
        headers=headers,
    )
    assert response.status_code == 201, response.text
    return response.json()


def register(client: TestClient, token: str, **fields: object):
    body = {
        "last_name": "Bamba",
        "first_names": "Fatou",
        "phone": "05 44 81 81 07",
        "attending": True,
        "seats": 2,
    }
    return client.post(f"/v1/registration/{token}", json={**body, **fields})


def requests_of(
    client: TestClient, headers: dict[str, str], event_id: str
) -> list[dict]:
    return client.get(
        f"/v1/events/{event_id}/registration-requests", headers=headers
    ).json()


def invitations_queued(event_id: str) -> set[str]:
    async def run() -> set[str]:
        conn = await asyncpg.connect(TEST_DATABASE_URL)
        rows = await conn.fetch(
            "SELECT g.display_name FROM messages m JOIN guests g ON g.id = m.guest_id"
            " WHERE g.event_id = $1 AND m.kind = 'invitation'",
            uuid.UUID(event_id),
        )
        await conn.close()
        return {r["display_name"] for r in rows}

    return asyncio.run(run())


def test_register_then_approve_or_reject(
    client: TestClient, organizer: dict[str, str]
) -> None:
    event_id = new_event(client, organizer, ["Famille", "Collègues"])
    link = new_link(client, organizer, event_id, "Famille")
    assert link["category"] == "Famille" and link["active"] and link["pending"] == 0

    public = client.get(f"/v1/registration/{link['token']}").json()
    assert public["open"] is True and "category" not in public

    # Refus du formulaire : sans nom, numéro invalide.
    no_name = register(client, link["token"], last_name="", first_names="")
    assert (
        no_name.status_code == 400 and no_name.json()["detail"]["field"] == "last_name"
    )
    bad_phone = register(client, link["token"], phone="07 07 1")
    assert (
        bad_phone.status_code == 400 and bad_phone.json()["detail"]["field"] == "phone"
    )

    assert register(client, link["token"]).status_code == 202
    # Même numéro : la demande est mise à jour, pas doublée.
    assert register(client, link["token"], seats=3).status_code == 202
    assert (
        register(
            client,
            link["token"],
            last_name="Diallo",
            first_names="Moussa",
            phone="07 07 22 33 44",
            attending=False,
        ).status_code
        == 202
    )
    fatou, moussa = sorted(
        requests_of(client, organizer, event_id), key=lambda r: r["display_name"]
    )
    assert (
        fatou["display_name"] == "Fatou Bamba"
        and fatou["seats"] == 3
        and fatou["status"] == "pending"
    )
    assert fatou["phone"] == "+2250544818107" and fatou["category"] == "Famille"
    assert moussa["attending"] is False

    approved = client.post(
        f"/v1/registration-requests/{fatou['id']}/approve", headers=organizer
    )
    assert approved.status_code == 200, approved.text
    assert approved.json()["status"] == "approved"
    again = client.post(
        f"/v1/registration-requests/{fatou['id']}/approve", headers=organizer
    )
    assert again.status_code == 409
    rejected = client.post(
        f"/v1/registration-requests/{moussa['id']}/reject", headers=organizer
    )
    assert rejected.json()["status"] == "rejected"

    [guest] = client.get(f"/v1/events/{event_id}/guests", headers=organizer).json()
    assert guest["display_name"] == "Fatou Bamba" and guest["category"] == "Famille"
    assert (
        guest["rsvp_status"] == "confirmed"
        and guest["attending_seats"] == 3
        and guest["seats"] == 3
    )

    # Déjà invitée : même réponse, aucune nouvelle demande (le lien ne dit pas qui est sur la liste).
    assert register(client, link["token"]).status_code == 202
    assert (
        sum(r["status"] == "pending" for r in requests_of(client, organizer, event_id))
        == 0
    )

    # Un autre organisateur ne voit ni ne valide rien.
    other = {"Authorization": "Bearer inconnu"}
    assert (
        client.get(
            f"/v1/events/{event_id}/registration-requests", headers=other
        ).status_code
        == 401
    )


def test_new_link_revokes_old_and_closed_form(
    client: TestClient, organizer: dict[str, str]
) -> None:
    event_id = new_event(client, organizer, ["Famille"])
    first = new_link(client, organizer, event_id, "Famille")
    second = new_link(client, organizer, event_id, "Famille")
    links = client.get(
        f"/v1/events/{event_id}/registration-links", headers=organizer
    ).json()
    assert [(link["id"], link["active"]) for link in links] == [
        (second["id"], True),
        (first["id"], False),
    ]
    assert client.get(f"/v1/registration/{first['token']}").json()["open"] is False
    assert register(client, first["token"]).status_code == 409

    revoked = client.post(
        f"/v1/events/{event_id}/registration-links/{second['id']}/revoke",
        headers=organizer,
    )
    assert revoked.json()["active"] is False
    assert register(client, second["token"]).status_code == 409
    assert client.get("/v1/registration/inconnu").status_code == 404

    # Date limite passée : formulaire fermé.
    third = new_link(client, organizer, event_id, "Famille")
    sql(
        "UPDATE events SET rsvp_deadline = now() - interval '1 day' WHERE id = $1",
        uuid.UUID(event_id),
    )
    assert client.get(f"/v1/registration/{third['token']}").json()["open"] is False


def test_card_sent_after_approval_when_invitations_are_out(
    client: TestClient, organizer: dict[str, str]
) -> None:
    event_id, _ = invited(client, organizer)
    queued = client.post(
        f"/v1/events/{event_id}/whatsapp/invitations", headers=organizer
    )
    assert queued.status_code == 202, queued.text
    link = new_link(client, organizer, event_id, "VIP")
    register(client, link["token"])
    register(
        client,
        link["token"],
        last_name="Diallo",
        first_names="Moussa",
        phone="07 07 22 33 44",
        attending=False,
    )
    for req in requests_of(client, organizer, event_id):
        client.post(f"/v1/registration-requests/{req['id']}/approve", headers=organizer)

    guests = {
        g["display_name"]: g
        for g in client.get(f"/v1/events/{event_id}/guests", headers=organizer).json()
    }
    assert (
        guests["Fatou Bamba"]["invitation_token"]
        and guests["Moussa Diallo"]["invitation_token"]
    )
    # Jean (liste importée) et Fatou (inscrite, vient) ; Moussa ne vient pas : rien ne lui est envoyé.
    assert invitations_queued(event_id) == {"Jean Konan", "Fatou Bamba"}


def test_rate_limit(
    client: TestClient, organizer: dict[str, str], monkeypatch: pytest.MonkeyPatch
) -> None:
    event_id = new_event(client, organizer, ["Famille"])
    link = new_link(client, organizer, event_id, "Famille")
    monkeypatch.setattr(registration, "REGISTRATIONS_PER_HOUR", 1)
    assert register(client, link["token"]).status_code == 202
    assert register(client, link["token"], phone="07 07 22 33 44").status_code == 429
