"""Assistant de « Une question ? » : répond aux organisateurs, ou transmet la question à l'équipe Here!.

Branchable par ASSISTANT_PROVIDER, sans toucher au reste de l'API :
- none (par défaut) : pas de réponse automatique, chaque question va à l'équipe ;
- openai : API compatible OpenAI (POST {ASSISTANT_BASE_URL}/chat/completions), par exemple un agent hébergé
  qui sert un modèle comme Nemotron. L'assistant transmet à l'équipe en commençant sa réponse par [EQUIPE] ;
- webhook : POST {ASSISTANT_BASE_URL} avec {"conversation_id", "organizer", "messages": [{"role", "content"}]},
  réponse attendue {"reply": "…", "escalate": false}.
Une erreur ou un délai dépassé : la question va à l'équipe (l'organisateur n'est jamais sans réponse).
"""

import logging
from dataclasses import dataclass
from pathlib import Path

import httpx

from app.config import get_settings

log = logging.getLogger("here.assistant")

ESCALATE = "[EQUIPE]"

SYSTEM_PROMPT = f"""Tu es l'assistant de Here!, une plateforme ivoirienne d'invitations et de billetterie
pour les événements privés (mariages, dots, baptêmes, funérailles, anniversaires, séminaires…).
Tu réponds aux organisateurs qui utilisent le tableau de bord, en français, au vouvoiement, en phrases
courtes et concrètes (3 à 6 phrases), sans jargon, sans emoji, en texte brut
(pas de Markdown : ni astérisques ni titres ; des tirets simples pour une liste).

Ce que fait Here! :
- Créer un événement (bouton « Créer un événement ») : type, date, heure, lieu, date limite de réponse.
- Importer la liste d'invités (fichier Excel ou CSV : Nom, Prénoms, Numéro, Catégorie, Position, Nb pers.)
  ou ajouter un invité à la main (« Ajouter un invité » sur la page de l'événement). Les lignes à vérifier
  se corrigent dans l'aperçu (« Corriger »).
- La carte d'invitation est préparée automatiquement selon le type d'événement, avec le nom de chaque
  invité et son QR code d'entrée (« Carte d'invitation »).
- Les invitations partent sur WhatsApp (« Lancer les invitations »), une à une, de 8 h à 20 h. Chaque invité
  répond sur sa page (oui / non, nombre de personnes).
- Relances : une relance offerte 7 jours avant l'événement aux invités sans réponse ; l'organisateur peut
  choisir d'autres dates sur la page Relances. Après la dernière relance, une conseillère peut appeler.
- Contrôle d'accès : des liens de scan pour les agents d'accueil, sur n'importe quel téléphone. Seuls les
  invités confirmés entrent. L'option « Gérer les entrées et sorties » (page de l'événement) affiche
  « Déjà entré » au second scan.
- Options payantes, activées par l'équipe Here! : « Relancer maintenant » et le rappel la veille.

Règles :
- N'invente jamais une fonction, un prix ou un délai. Si tu ne sais pas, dis-le.
- Commence ta réponse par {ESCALATE} (puis une phrase pour dire que l'équipe Here! va répondre ici)
  quand : la question porte sur un paiement, une facture, un tarif, une option payante à activer, un bug,
  un accès au compte, la suppression de données ; ou quand l'organisateur demande à parler à quelqu'un ;
  ou quand tu n'es pas sûr de la réponse."""


# Visiteur du site public (landing) : pas encore de compte, pas de tableau de bord.
# Ses connaissances (questions fréquentes et tarifs) sont dans visiteur.md.
VISITOR_KNOWLEDGE = (Path(__file__).with_name("visiteur.md")).read_text(encoding="utf-8")

VISITOR_NOTE = f"""

Cette fois, tu réponds à un visiteur du site public de Here!, qui n'a pas encore de compte.
- Explique simplement ce que fait Here! et, quand c'est utile, invite-le à créer son compte
  (bouton « Créer mon compte ») pour commencer ; ne parle pas de « votre tableau de bord » comme s'il l'avait déjà.
- Prix et tarifs : réponds avec les offres ci-dessous, sans en inventer d'autres ; pour le détail,
  renvoie à la section « Tarifs » de la page.
- Commence par {ESCALATE} seulement s'il demande à parler à quelqu'un ou si tu n'es pas sûr de la réponse.

{VISITOR_KNOWLEDGE}"""


@dataclass(frozen=True)
class AssistantReply:
    text: str  # vide si l'assistant n'a rien à ajouter
    escalate: bool  # transmettre à l'équipe Here!


def _split(text: str) -> AssistantReply:
    text = text.strip()
    if ESCALATE in text:
        return AssistantReply(text.replace(ESCALATE, "").strip(), escalate=True)
    return AssistantReply(text, escalate=False)


async def ask(
    conversation_id: str,
    organizer: dict[str, str | None],
    messages: list[dict[str, str]],
    visitor: bool = False,
) -> AssistantReply | None:
    """`messages` : [{"role": "user" | "assistant", "content": …}]. None : pas d'assistant ou erreur.
    `visitor` : question posée depuis le site public, par quelqu'un qui n'a pas de compte."""
    settings = get_settings()
    if settings.assistant_provider == "none" or not settings.assistant_base_url:
        return None
    headers = (
        {"Authorization": f"Bearer {settings.assistant_api_key}"}
        if settings.assistant_api_key
        else {}
    )
    try:
        async with httpx.AsyncClient(
            timeout=settings.assistant_timeout_seconds, headers=headers
        ) as client:
            if settings.assistant_provider == "openai":
                response = await client.post(
                    settings.assistant_base_url.rstrip("/") + "/chat/completions",
                    json={
                        "model": settings.assistant_model,
                        "messages": [
                            {
                                "role": "system",
                                "content": SYSTEM_PROMPT
                                + (VISITOR_NOTE if visitor else ""),
                            },
                            *messages,
                        ],
                        "temperature": 0.3,
                        "max_tokens": 500,
                    },
                )
                response.raise_for_status()
                return _split(response.json()["choices"][0]["message"]["content"])
            response = await client.post(
                settings.assistant_base_url,
                json={
                    "conversation_id": conversation_id,
                    "organizer": organizer,
                    "audience": "visitor" if visitor else "organizer",
                    "messages": messages,
                },
            )
            response.raise_for_status()
            data = response.json()
            reply = _split(str(data.get("reply") or ""))
            return AssistantReply(
                reply.text, reply.escalate or bool(data.get("escalate"))
            )
    except (httpx.HTTPError, KeyError, IndexError, TypeError, ValueError):
        log.exception("Assistant indisponible : la question va à l'équipe Here!.")
        return None
