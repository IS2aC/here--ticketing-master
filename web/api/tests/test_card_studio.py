"""Studio de cartes V2 : jobs créés par l'organisateur, exécutés par le worker du studio (ADR-005)."""

import base64
import uuid
from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient

import app.config
from tests.test_custom_card import image
from tests.test_guest_response import sql
from tests.test_imports import new_event

pytestmark = pytest.mark.db

TOKEN = {"X-Studio-Token": "jeton-du-worker"}
BRIEF = {
    "facts": {"type": "mariage", "title": "Mariage"},
    "intent": "Kente et or",
    "portrait": False,
}


@pytest.fixture(autouse=True)
def worker_token(monkeypatch: pytest.MonkeyPatch) -> Iterator[None]:
    settings = app.config.env_settings().model_copy(
        update={
            "studio_worker_token": TOKEN["X-Studio-Token"],
            "studio_lease_seconds": 90,
        }
    )
    monkeypatch.setattr(app.config, "_current", settings)
    yield


def jobs(event_id: str) -> str:
    return f"/v1/events/{event_id}/card/studio/jobs"


def create(
    client: TestClient, headers: dict[str, str], event_id: str, mode: str = "express"
):
    return client.post(
        jobs(event_id), json={"mode": mode, "brief": BRIEF}, headers=headers
    )


def claim(client: TestClient) -> dict:
    response = client.post("/internal/studio/claim", headers=TOKEN)
    assert response.status_code == 200, response.text
    return response.json()


def b64(content: bytes) -> str:
    return base64.b64encode(content).decode()


def test_full_job(client: TestClient, organizer: dict[str, str]) -> None:
    event_id = new_event(client, organizer, ["VIP"])
    created = create(client, organizer, event_id)
    assert created.status_code == 202
    job = created.json()
    assert job["status"] == "queued" and job["candidates"] == []

    # Un seul job actif par organisateur.
    assert create(client, organizer, event_id).json()["detail"]["code"] == "busy"

    claimed = claim(client)
    assert (
        claimed["id"] == job["id"]
        and claimed["brief"] == BRIEF
        and claimed["mode"] == "express"
    )
    # Personne d'autre ne le prend.
    assert client.post("/internal/studio/claim", headers=TOKEN).status_code == 204

    beat = client.post(
        f"/internal/studio/jobs/{job['id']}/heartbeat",
        json={"stage": "generating", "usage": {"llm": 3, "images": 0}},
        headers=TOKEN,
    )
    assert beat.json() == {"cancel": False}
    latest = client.get(f"{jobs(event_id)}/latest", headers=organizer).json()
    assert latest["status"] == "running" and latest["stage"] == "generating"
    assert latest["usage"] == {"llm": 3, "images": 0}

    preview, background = image(108, 135, "JPEG"), image(200, 250, "PNG")
    document = {"schemaVersion": 1, "id": "doc", "assets": {}}
    result = {
        "quality": "below-threshold",
        "candidates": [
            {
                "name": "Kente et or",
                "rationale": "Le pagne, en matière.",
                "score": 6.8,
                "summary": "Sobre.",
                "preview": "carte-0.jpg",
                "document": document,
                "images": {"img-1": "image-0-fond.png"},
            }
        ],
        "failures": [],
    }
    done = client.post(
        f"/internal/studio/jobs/{job['id']}/complete",
        json={
            "usage": {"llm": 4, "images": 1},
            "result": result,
            "files": [
                {"name": "carte-0.jpg", "data": b64(preview)},
                {"name": "image-0-fond.png", "data": b64(background)},
            ],
        },
        headers=TOKEN,
    )
    assert done.status_code == 204, done.text

    latest = client.get(f"{jobs(event_id)}/latest", headers=organizer).json()
    assert latest["status"] == "completed" and latest["quality"] == "below-threshold"
    assert latest["candidates"] == [
        {
            "index": 0,
            "name": "Kente et or",
            "rationale": "Le pagne, en matière.",
            "score": 6.8,
            "summary": "Sobre.",
            "preview": "carte-0.jpg",
        }
    ]
    url = f"{jobs(event_id)}/{job['id']}"
    assert client.get(f"{url}/candidates/0", headers=organizer).json() == {
        "document": document,
        "images": {"img-1": "image-0-fond.png"},
    }
    assert client.get(f"{url}/candidates/1", headers=organizer).status_code == 404
    served = client.get(f"{url}/files/image-0-fond.png", headers=organizer)
    assert (
        served.content == background and served.headers["content-type"] == "image/png"
    )

    # Fini : un nouveau job est possible.
    assert create(client, organizer, event_id).status_code == 202
    client.post(
        f"{jobs(event_id)}/{client.get(f'{jobs(event_id)}/latest', headers=organizer).json()['id']}/cancel",
        headers=organizer,
    )


def test_private(client: TestClient, organizer: dict[str, str]) -> None:
    event_id = new_event(client, organizer, ["VIP"])
    job = create(client, organizer, event_id).json()
    other = client.post(
        "/v1/auth/register",
        json={
            "first_name": "A",
            "last_name": "B",
            "phone": "0700000099",
            "password": "mot-de-passe",
        },
    ).json()
    intruder = {"Authorization": f"Bearer {other['access_token']}"}
    assert client.get(f"{jobs(event_id)}/latest", headers=intruder).status_code == 404
    assert create(client, intruder, event_id).status_code == 404
    assert (
        client.post(
            f"{jobs(event_id)}/{job['id']}/cancel", headers=intruder
        ).status_code
        == 404
    )
    # Annulé en file : tout de suite.
    cancelled = client.post(
        f"{jobs(event_id)}/{job['id']}/cancel", headers=organizer
    ).json()
    assert cancelled["status"] == "cancelled"
    assert client.post("/internal/studio/claim", headers=TOKEN).status_code == 204


def test_worker_routes_need_the_token(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    assert (
        client.post(
            "/internal/studio/claim", headers={"X-Studio-Token": "faux"}
        ).status_code
        == 401
    )
    assert client.post("/internal/studio/claim").status_code == 401
    # Sans jeton configuré : les routes n'existent pas.
    monkeypatch.setattr(
        app.config,
        "_current",
        app.config.env_settings().model_copy(update={"studio_worker_token": ""}),
    )
    assert client.post("/internal/studio/claim", headers=TOKEN).status_code == 404


def test_cancel_while_running(client: TestClient, organizer: dict[str, str]) -> None:
    event_id = new_event(client, organizer, ["VIP"])
    job = create(client, organizer, event_id, "studio").json()
    claim(client)
    running = client.post(
        f"{jobs(event_id)}/{job['id']}/cancel", headers=organizer
    ).json()
    assert running["status"] == "running"
    beat = client.post(
        f"/internal/studio/jobs/{job['id']}/heartbeat",
        json={"stage": "planning", "usage": {"llm": 2, "images": 0}},
        headers=TOKEN,
    )
    assert beat.json() == {"cancel": True}
    client.post(
        f"/internal/studio/jobs/{job['id']}/fail",
        json={"usage": {"llm": 2, "images": 0}, "error": "annulé", "cancelled": True},
        headers=TOKEN,
    )
    latest = client.get(f"{jobs(event_id)}/latest", headers=organizer).json()
    assert latest["status"] == "cancelled" and latest["error"] is None


def test_failure_and_bad_files(client: TestClient, organizer: dict[str, str]) -> None:
    event_id = new_event(client, organizer, ["VIP"])
    job = create(client, organizer, event_id).json()
    claim(client)
    refused = client.post(
        f"/internal/studio/jobs/{job['id']}/complete",
        json={
            "usage": {"llm": 4, "images": 1},
            "result": {"candidates": []},
            "files": [{"name": "carte-0.jpg", "data": b64(b"<script>")}],
        },
        headers=TOKEN,
    )
    assert refused.status_code == 422
    client.post(
        f"/internal/studio/jobs/{job['id']}/fail",
        json={
            "usage": {"llm": 1, "images": 0},
            "error": "Aucune carte n'a passé les contrôles.",
        },
        headers=TOKEN,
    )
    latest = client.get(f"{jobs(event_id)}/latest", headers=organizer).json()
    assert (
        latest["status"] == "failed"
        and latest["error"] == "Aucune carte n'a passé les contrôles."
    )


def test_lost_lease(client: TestClient, organizer: dict[str, str]) -> None:
    """Worker tombé : au prochain passage, le job est marqué interrompu, pas relancé (appels facturés)."""
    event_id = new_event(client, organizer, ["VIP"])
    job = create(client, organizer, event_id).json()
    claim(client)
    sql(
        "UPDATE card_studio_jobs SET lease_until = now() - interval '1 second' WHERE id = $1",
        uuid.UUID(job["id"]),
    )
    assert client.post("/internal/studio/claim", headers=TOKEN).status_code == 204
    latest = client.get(f"{jobs(event_id)}/latest", headers=organizer).json()
    assert latest["status"] == "failed" and "interrompu" in latest["error"]
    # Le résultat d'un worker qui revient trop tard est refusé.
    late = client.post(
        f"/internal/studio/jobs/{job['id']}/complete",
        json={
            "usage": {"llm": 4, "images": 1},
            "result": {"candidates": []},
            "files": [],
        },
        headers=TOKEN,
    )
    assert late.status_code == 409
    beat = client.post(
        f"/internal/studio/jobs/{job['id']}/heartbeat",
        json={"stage": "planning", "usage": {"llm": 2, "images": 0}},
        headers=TOKEN,
    )
    assert beat.json() == {"cancel": True}
