"""Lien d'inscription : l'organisateur partage un lien par catégorie ; chaque personne qui l'ouvre demande à être
invitée (nom, numéro WhatsApp, réponse). L'organisateur valide ou refuse ; validée, la demande devient un invité
de la catégorie, avec sa réponse. Si les invitations sont déjà parties, sa carte part à son tour."""

import secrets
import uuid
from collections import defaultdict, deque
from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, HTTPException, Request, Response, status
from sqlalchemy import and_, case, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import CurrentAuth, DbSession, client_ip
from app.guest_import import guest_key
from app.messaging import _ACTIVE, _DONE
from app.models import (
    Event,
    EventStatus,
    Guest,
    GuestCategory,
    Invitation,
    Message,
    MessageKind,
    RegistrationLink,
    RegistrationRequest,
    RegistrationStatus,
    RsvpStatus,
)
from app.phone import normalize_phone
from app.plans import ensure_guest_room
from app.routers.events import owned_event
from app.routers.invitations import responses_until
from app.schemas import (
    PublicRegistration,
    RegistrationIn,
    RegistrationLinkIn,
    RegistrationLinkOut,
    RegistrationRequestOut,
)

router = APIRouter(tags=["inscription"])

LINK_NOT_FOUND = HTTPException(
    status.HTTP_404_NOT_FOUND, detail="Lien d'inscription introuvable."
)
REQUEST_NOT_FOUND = HTTPException(
    status.HTTP_404_NOT_FOUND, detail="Demande introuvable."
)

# --- Organisateur ------------------------------------------------------------------------


async def _links_out(
    db: AsyncSession, event_id: uuid.UUID
) -> list[RegistrationLinkOut]:
    counts = (
        select(
            RegistrationRequest.link_id,
            func.count()
            .filter(RegistrationRequest.status == RegistrationStatus.pending)
            .label("pending"),
            func.count()
            .filter(RegistrationRequest.status == RegistrationStatus.approved)
            .label("approved"),
        )
        .group_by(RegistrationRequest.link_id)
        .subquery()
    )
    rows = await db.execute(
        select(
            RegistrationLink, GuestCategory.name, counts.c.pending, counts.c.approved
        )
        .join(GuestCategory, GuestCategory.id == RegistrationLink.category_id)
        .outerjoin(counts, counts.c.link_id == RegistrationLink.id)
        .where(RegistrationLink.event_id == event_id)
        .order_by(RegistrationLink.revoked_at.is_not(None), GuestCategory.name)
    )
    return [
        RegistrationLinkOut(
            id=link.id,
            category_id=link.category_id,
            category=name,
            token=link.token,
            created_at=link.created_at,
            active=link.revoked_at is None,
            pending=pending or 0,
            approved=approved or 0,
        )
        for link, name, pending, approved in rows
    ]


@router.get("/events/{event_id}/registration-links")
async def list_links(
    event_id: uuid.UUID, auth: CurrentAuth, db: DbSession
) -> list[RegistrationLinkOut]:
    event = await owned_event(db, event_id, auth.user.id)
    return await _links_out(db, event.id)


@router.post(
    "/events/{event_id}/registration-links", status_code=status.HTTP_201_CREATED
)
async def create_link(
    event_id: uuid.UUID, body: RegistrationLinkIn, auth: CurrentAuth, db: DbSession
) -> RegistrationLinkOut:
    """Nouveau lien pour une catégorie. L'ancien lien de cette catégorie est désactivé (lien qui a trop circulé)."""
    event = await owned_event(db, event_id, auth.user.id)
    category = await db.scalar(
        select(GuestCategory).where(
            GuestCategory.id == body.category_id, GuestCategory.event_id == event.id
        )
    )
    if category is None:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            detail={
                "field": "category_id",
                "message": "Choisissez une catégorie de l'événement.",
            },
        )
    now = datetime.now(UTC)
    for old in await db.scalars(
        select(RegistrationLink).where(
            RegistrationLink.category_id == category.id,
            RegistrationLink.revoked_at.is_(None),
        )
    ):
        old.revoked_at = now
    await db.flush()
    link = RegistrationLink(
        event_id=event.id, category_id=category.id, token=secrets.token_urlsafe(24)
    )
    db.add(link)
    await db.commit()
    return next(out for out in await _links_out(db, event.id) if out.id == link.id)


@router.post("/events/{event_id}/registration-links/{link_id}/revoke")
async def revoke_link(
    event_id: uuid.UUID, link_id: uuid.UUID, auth: CurrentAuth, db: DbSession
) -> RegistrationLinkOut:
    """Ferme le formulaire. Les demandes déjà reçues restent à valider."""
    event = await owned_event(db, event_id, auth.user.id)
    link = await db.scalar(
        select(RegistrationLink).where(
            RegistrationLink.id == link_id, RegistrationLink.event_id == event.id
        )
    )
    if link is None:
        raise LINK_NOT_FOUND
    link.revoked_at = link.revoked_at or datetime.now(UTC)
    await db.commit()
    return next(out for out in await _links_out(db, event.id) if out.id == link.id)


def _request_out(req: RegistrationRequest, category: str) -> RegistrationRequestOut:
    return RegistrationRequestOut(
        id=req.id,
        category=category,
        display_name=req.display_name,
        phone=req.phone,
        attending=req.attending,
        seats=req.seats,
        message=req.message,
        status=req.status,
        created_at=req.created_at,
        decided_at=req.decided_at,
        guest_id=req.guest_id,
    )


def _requests_query():
    return (
        select(RegistrationRequest, GuestCategory.name)
        .join(RegistrationLink, RegistrationLink.id == RegistrationRequest.link_id)
        .join(GuestCategory, GuestCategory.id == RegistrationLink.category_id)
    )


@router.get("/events/{event_id}/registration-requests")
async def list_requests(
    event_id: uuid.UUID, auth: CurrentAuth, db: DbSession
) -> list[RegistrationRequestOut]:
    """Demandes de l'événement : celles en attente d'abord, les plus récentes en tête."""
    event = await owned_event(db, event_id, auth.user.id)
    rows = await db.execute(
        _requests_query()
        .where(RegistrationRequest.event_id == event.id)
        .order_by(
            case(
                (RegistrationRequest.status == RegistrationStatus.pending, 0), else_=1
            ),
            RegistrationRequest.created_at.desc(),
        )
    )
    return [_request_out(req, name) for req, name in rows]


async def _pending_request(
    db: AsyncSession, request_id: uuid.UUID, user_id: uuid.UUID
) -> tuple[RegistrationRequest, str, Event, uuid.UUID]:
    row = (
        await db.execute(
            _requests_query()
            .add_columns(Event, RegistrationLink.category_id)
            .join(Event, Event.id == RegistrationRequest.event_id)
            .where(RegistrationRequest.id == request_id, Event.user_id == user_id)
            .with_for_update(of=RegistrationRequest)
        )
    ).one_or_none()
    if row is None:
        raise REQUEST_NOT_FOUND
    req, category, event, category_id = row
    if req.status != RegistrationStatus.pending:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            detail={"message": "Cette demande a déjà été traitée."},
        )
    return req, category, event, category_id


async def _invitations_sent(db: AsyncSession, event_id: uuid.UUID) -> bool:
    """Les invitations de l'événement sont-elles déjà parties (ou en file) ?"""
    return bool(
        await db.scalar(
            select(Message.id)
            .join(Guest, Guest.id == Message.guest_id)
            .where(
                Guest.event_id == event_id,
                Message.kind == MessageKind.invitation,
                Message.status.in_((*_ACTIVE, *_DONE)),
            )
            .limit(1)
        )
    )


@router.post("/registration-requests/{request_id}/approve")
async def approve(
    request_id: uuid.UUID, auth: CurrentAuth, db: DbSession
) -> RegistrationRequestOut:
    """Valide une demande : la personne devient invitée de la catégorie du lien, avec sa réponse.
    Carte déjà préparée : elle a la sienne ; invitations déjà parties : la sienne part aussi (si elle vient)."""
    req, category, event, category_id = await _pending_request(
        db, request_id, auth.user.id
    )
    existing = await db.execute(
        select(Guest.phone, Guest.display_name).where(Guest.event_id == event.id)
    )
    key = guest_key(req.phone, req.display_name)
    same = next((name for p, name in existing if guest_key(p, name) == key), None)
    if same:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            detail={"message": f"Déjà dans la liste : {same}. Refusez cette demande."},
        )
    await ensure_guest_room(db, event, 1)
    guest = Guest(
        event_id=event.id,
        category_id=category_id,
        last_name=req.last_name,
        first_names=req.first_names,
        display_name=req.display_name,
        phone=req.phone,
        phone_valid=True,
        seats=req.seats,
        rsvp_status=RsvpStatus.confirmed if req.attending else RsvpStatus.declined,
        attending_seats=req.seats if req.attending else 0,
        rsvp_message=req.message,
        responded_at=req.created_at,
    )
    db.add(guest)
    await db.flush()
    card_id = await db.scalar(
        select(Invitation.event_card_id)
        .join(Guest, Guest.id == Invitation.guest_id)
        .where(Guest.event_id == event.id)
        .limit(1)
    )
    if card_id is not None:
        sent = await _invitations_sent(db, event.id)
        db.add(
            Invitation(
                guest_id=guest.id,
                event_card_id=card_id,
                token=secrets.token_urlsafe(24),
            )
        )
        if sent and req.attending:
            db.add(Message(guest_id=guest.id, kind=MessageKind.invitation))
    req.status = RegistrationStatus.approved
    req.guest_id = guest.id
    req.decided_at = datetime.now(UTC)
    await db.commit()
    return _request_out(req, category)


@router.post("/registration-requests/{request_id}/reject")
async def reject(
    request_id: uuid.UUID, auth: CurrentAuth, db: DbSession
) -> RegistrationRequestOut:
    """Refuse une demande. La personne n'est pas prévenue."""
    req, category, _, _ = await _pending_request(db, request_id, auth.user.id)
    req.status = RegistrationStatus.rejected
    req.decided_at = datetime.now(UTC)
    await db.commit()
    return _request_out(req, category)


# --- Formulaire public (le jeton du lien est la seule clé) ---------------------------------

REGISTRATIONS_PER_HOUR = 10  # par adresse IP : freine les inscriptions en masse
# shortcut: compteur en mémoire, propre à chaque processus de l'API ; une table si l'API passe à plusieurs workers.
_registration_calls: defaultdict[str, deque[datetime]] = defaultdict(deque)


def _allowed(ip: str | None) -> bool:
    now = datetime.now(UTC)
    calls = _registration_calls[ip or "?"]
    while calls and calls[0] < now - timedelta(hours=1):
        calls.popleft()
    if len(calls) >= REGISTRATIONS_PER_HOUR:
        return False
    calls.append(now)
    return True


async def _public_link(db: AsyncSession, token: str) -> tuple[RegistrationLink, Event]:
    row = (
        await db.execute(
            select(RegistrationLink, Event)
            .join(Event, Event.id == RegistrationLink.event_id)
            .where(RegistrationLink.token == token)
        )
    ).one_or_none()
    if row is None:
        raise LINK_NOT_FOUND
    return row[0], row[1]


def _open(link: RegistrationLink, event: Event) -> bool:
    return (
        link.revoked_at is None
        and event.status != EventStatus.cancelled
        and responses_until(event) > datetime.now(UTC)
    )


@router.get("/registration/{token}")
async def public_registration(token: str, db: DbSession) -> PublicRegistration:
    link, event = await _public_link(db, token)
    return PublicRegistration(
        event_type=event.type,
        title=event.title,
        starts_at=event.starts_at,
        location_name=event.location_name,
        location_address=event.location_address,
        open=_open(link, event),
        responses_until=responses_until(event),
    )


@router.post("/registration/{token}", status_code=status.HTTP_202_ACCEPTED)
async def register(
    token: str, body: RegistrationIn, request: Request, db: DbSession
) -> Response:
    """Enregistre la demande. La réponse est la même si le numéro est déjà invité ou déjà en attente :
    le lien ne permet pas de savoir qui est sur la liste."""
    link, event = await _public_link(db, token)
    if not _open(link, event):
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            detail={"message": "Les inscriptions sont fermées pour cet événement."},
        )
    display_name = " ".join(p for p in (body.first_names, body.last_name) if p)
    if not display_name:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            detail={
                "field": "last_name",
                "message": "Indiquez votre nom ou votre prénom.",
            },
        )
    phone = normalize_phone(body.phone)
    if phone is None:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            detail={
                "field": "phone",
                "message": "Ce numéro n'est pas valide. Exemple : 07 07 12 34 56.",
            },
        )
    if not _allowed(client_ip(request)):
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            detail={
                "message": "Trop de demandes depuis cet appareil. Réessayez dans une heure."
            },
        )
    fields = {
        "last_name": body.last_name,
        "first_names": body.first_names,
        "display_name": display_name,
        "attending": body.attending,
        "seats": body.seats if body.attending else 1,
        "message": body.message,
    }
    invited = await db.scalar(
        select(Guest.id).where(Guest.event_id == event.id, Guest.phone == phone)
    )
    if invited is None:
        pending = await db.scalar(
            select(RegistrationRequest)
            .where(
                and_(
                    RegistrationRequest.event_id == event.id,
                    RegistrationRequest.phone == phone,
                    RegistrationRequest.status == RegistrationStatus.pending,
                )
            )
            .with_for_update()
        )
        if pending is not None:  # même numéro : la demande est mise à jour
            for field, value in fields.items():
                setattr(pending, field, value)
            pending.link_id = link.id
        else:
            db.add(
                RegistrationRequest(
                    link_id=link.id, event_id=event.id, phone=phone, **fields
                )
            )
        try:
            await db.commit()
        except (
            IntegrityError
        ):  # même numéro envoyé deux fois en même temps : une demande suffit
            await db.rollback()
    return Response(status_code=status.HTTP_202_ACCEPTED)
