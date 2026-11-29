"""Bulle « Une question ? » de la landing : l'assistant répond à un visiteur sans compte (sans base de données)."""

import pytest
from fastapi.testclient import TestClient

from app import assistant
from app.assistant import AssistantReply
from app.routers import questions

URL = "/v1/questions/visitor"


@pytest.fixture(autouse=True)
def _fresh_limit() -> None:
    questions._visitor_calls.clear()


def ask(client: TestClient, *contents: str) -> dict:
    roles = ["user", "assistant"]
    messages = [{"role": roles[i % 2], "content": c} for i, c in enumerate(contents)]
    response = client.post(URL, json={"messages": messages})
    assert response.status_code == 200, response.text
    return response.json()


def test_visitor_gets_an_answer_with_history(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    seen: list[tuple[list[dict], bool]] = []

    async def fake(conversation_id, organizer_info, messages, visitor=False):
        seen.append((messages, visitor))
        return AssistantReply("Here! envoie vos cartes sur WhatsApp.", False)

    monkeypatch.setattr(assistant, "ask", fake)
    answer = ask(
        client,
        "Ça marche comment ?",
        "Here! prépare vos cartes.",
        "Et pour un baptême ?",
    )
    assert answer == {
        "reply": "Here! envoie vos cartes sur WhatsApp.",
        "escalate": False,
    }
    messages, visitor = seen[0]
    assert visitor is True
    assert [m["role"] for m in messages] == ["user", "assistant", "user"]


def test_visitor_without_assistant_or_handed_over(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    async def none(*args, **kwargs):
        return None

    monkeypatch.setattr(assistant, "ask", none)
    assert ask(client, "Quel est le prix ?") == {"reply": None, "escalate": False}

    async def hand_over(*args, **kwargs):
        return AssistantReply("L'équipe Here! vous répondra.", True)

    monkeypatch.setattr(assistant, "ask", hand_over)
    assert ask(client, "Je veux parler à quelqu'un") == {
        "reply": "L'équipe Here! vous répondra.",
        "escalate": True,
    }


def test_visitor_question_rules(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    async def fake(*args, **kwargs):
        return AssistantReply("Réponse.", False)

    monkeypatch.setattr(assistant, "ask", fake)
    # Le dernier message doit être la question du visiteur.
    last_is_assistant = [
        {"role": "user", "content": "Bonjour"},
        {"role": "assistant", "content": "Bonjour !"},
    ]
    assert client.post(URL, json={"messages": last_is_assistant}).status_code == 422
    assert client.post(URL, json={"messages": []}).status_code == 422
    assert (
        client.post(
            URL, json={"messages": [{"role": "user", "content": "x" * 1001}]}
        ).status_code
        == 422
    )

    # Limite par adresse IP.
    monkeypatch.setattr(questions, "VISITOR_PER_HOUR", 2)
    ask(client, "Une")
    ask(client, "Deux")
    response = client.post(
        URL, json={"messages": [{"role": "user", "content": "Trois"}]}
    )
    assert response.status_code == 429
