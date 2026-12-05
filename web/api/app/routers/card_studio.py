"""Studio de cartes V2 (Creative Engine V2, ADR-005) : jobs durables.

Deux publics :
- l'organisateur (par le serveur Next) crée un job, suit sa progression, l'annule, lit les cartes proposées ;
- le worker du studio (processus Node, même image que le frontend) réclame les jobs, signale sa progression et
  rend le résultat, par les routes /internal/studio, protégées par un jeton partagé. L'API reste la seule à
  toucher la base.

Le job ne remplace jamais la carte de l'événement : l'organisateur choisit une carte, que l'éditeur ouvre et
enregistre par ses routes habituelles (routers/card_design.py).
"""

import base64
import binascii
import hmac
import io
import json
import uuid
from datetime import UTC, datetime, timedelta
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Header, HTTPException, Response, status
from PIL import Image, UnidentifiedImageError
from pydantic import BaseModel, Field
from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError

from app.auth import CurrentAuth, DbSession
from app.config import get_settings
from app.models import CardStudioFile, CardStudioJob
from app.plans import use_ai_generation
from app.routers.events import owned_event
from app.routers.invitations import LOCKED, card_locked

router = APIRouter(tags=["studio de cartes"])
internal = APIRouter(prefix="/internal/studio", tags=["studio de cartes (worker)"])

MAX_BRIEF_BYTES = 32 * 1024
MAX_RESULT_BYTES = 2 * 1024 * 1024
MAX_FILE_BYTES = 10 * 1024 * 1024
MAX_FILES = 24
FORMATS = {"JPEG": "image/jpeg", "PNG": "image/png", "WEBP": "image/webp"}
STAGES = Literal["directing", "planning", "generating", "composing", "reviewing"]
ACTIVE = ("queued", "running")
INTERRUPTED = "Le studio s'est interrompu avant la fin. Relancez une création."

NOT_FOUND = HTTPException(
    status.HTTP_404_NOT_FOUND, detail={"message": "Aucune création en cours."}
)
BUSY = HTTPException(
    status.HTTP_409_CONFLICT,
    detail={
        "code": "busy",
        "message": "Une création est déjà en cours. Attendez la fin, ou annulez-la.",
    },
)


# ---------------------------------------------------------------------------------------------------------
# Organisateur


class StudioJobIn(BaseModel):
    mode: Literal["express", "studio"]
    # Faits de l'événement mis en forme par Here! (serveur Next), intention de l'organisateur, portrait.
    brief: dict[str, Any]


class StudioCandidateOut(BaseModel):
    index: int
    name: str
    rationale: str
    score: float | None
    summary: str | None
    preview: str


class StudioJobOut(BaseModel):
    id: uuid.UUID
    mode: str
    status: str
    stage: str | None
    usage: dict[str, Any]
    error: str | None
    quality: str | None
    candidates: list[StudioCandidateOut]
    created_at: datetime
    finished_at: datetime | None


def _out(job: CardStudioJob) -> StudioJobOut:
    result = job.result or {}
    candidates = [
        StudioCandidateOut(
            index=i,
            name=str(c.get("name", "")),
            rationale=str(c.get("rationale", "")),
            score=c.get("score"),
            summary=c.get("summary"),
            preview=str(c.get("preview", "")),
        )
        for i, c in enumerate(result.get("candidates", []))
    ]
    return StudioJobOut(
        id=job.id,
        mode=job.mode,
        status=job.status,
        stage=job.stage,
        usage=job.usage,
        error=job.error,
        quality=result.get("quality"),
        candidates=candidates,
        created_at=job.created_at,
        finished_at=job.finished_at,
    )


async def _owned_job(
    db: DbSession, event_id: uuid.UUID, job_id: uuid.UUID, user_id: uuid.UUID
) -> CardStudioJob:
    await owned_event(db, event_id, user_id)
    job = await db.scalar(
        select(CardStudioJob).where(
            CardStudioJob.id == job_id,
            CardStudioJob.event_id == event_id,
            CardStudioJob.user_id == user_id,
        )
    )
    if job is None:
        raise NOT_FOUND
    return job


@router.post(
    "/events/{event_id}/card/studio/jobs", status_code=status.HTTP_202_ACCEPTED
)
async def create_job(
    event_id: uuid.UUID, body: StudioJobIn, auth: CurrentAuth, db: DbSession
) -> StudioJobOut:
    event = await owned_event(db, event_id, auth.user.id)
    if await card_locked(db, event.id):
        raise LOCKED
    if len(json.dumps(body.brief, separators=(",", ":"))) > MAX_BRIEF_BYTES:
        raise HTTPException(
            status.HTTP_413_CONTENT_TOO_LARGE,
            detail={"message": "Demande trop longue."},
        )
    await use_ai_generation(db, event)
    job = CardStudioJob(
        event_id=event.id, user_id=auth.user.id, mode=body.mode, brief=body.brief
    )
    db.add(job)
    try:
        await db.commit()
    except IntegrityError:
        # Index unique partiel : un seul job actif par organisateur.
        await db.rollback()
        raise BUSY from None
    await db.refresh(job)
    return _out(job)


@router.post(
    "/events/{event_id}/card/ai-generations", status_code=status.HTTP_204_NO_CONTENT
)
async def count_ai_generation(
    event_id: uuid.UUID, auth: CurrentAuth, db: DbSession
) -> Response:
    """Compte une génération d'image de l'éditeur (« Créer avec l'IA », serveur Next) avant de la lancer ;
    409 si l'offre de l'événement n'en a plus."""
    event = await owned_event(db, event_id, auth.user.id)
    await use_ai_generation(db, event)
    await db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/events/{event_id}/card/studio/jobs/latest")
async def latest_job(
    event_id: uuid.UUID, auth: CurrentAuth, db: DbSession
) -> StudioJobOut:
    """Dernier job de l'événement : l'interface reprend là où elle en était après un rechargement."""
    await owned_event(db, event_id, auth.user.id)
    job = await db.scalar(
        select(CardStudioJob)
        .where(
            CardStudioJob.event_id == event_id, CardStudioJob.user_id == auth.user.id
        )
        .order_by(CardStudioJob.created_at.desc())
        .limit(1)
    )
    if job is None:
        raise NOT_FOUND
    return _out(job)


@router.post(
    "/events/{event_id}/card/studio/jobs/{job_id}/cancel",
    status_code=status.HTTP_202_ACCEPTED,
)
async def cancel_job(
    event_id: uuid.UUID, job_id: uuid.UUID, auth: CurrentAuth, db: DbSession
) -> StudioJobOut:
    """Annulation coopérative : un job en file s'arrête tout de suite ; en cours, le worker l'arrête à son
    prochain battement."""
    job = await _owned_job(db, event_id, job_id, auth.user.id)
    if job.status == "queued":
        job.status = "cancelled"
        job.finished_at = datetime.now(UTC)
    elif job.status == "running":
        job.cancel_requested = True
    await db.commit()
    return _out(job)


@router.get("/events/{event_id}/card/studio/jobs/{job_id}/candidates/{index}")
async def candidate_document(
    event_id: uuid.UUID, job_id: uuid.UUID, index: int, auth: CurrentAuth, db: DbSession
) -> dict[str, Any]:
    """Document éditable d'une carte proposée, et le fichier de chacune de ses images (par ressource)."""
    job = await _owned_job(db, event_id, job_id, auth.user.id)
    candidates = (job.result or {}).get("candidates", [])
    if not 0 <= index < len(candidates):
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Carte introuvable.")
    candidate = candidates[index]
    return {
        "document": candidate.get("document"),
        "images": candidate.get("images", {}),
    }


@router.get("/events/{event_id}/card/studio/jobs/{job_id}/files/{name}")
async def job_file(
    event_id: uuid.UUID, job_id: uuid.UUID, name: str, auth: CurrentAuth, db: DbSession
) -> Response:
    await _owned_job(db, event_id, job_id, auth.user.id)
    file = await db.get(CardStudioFile, (job_id, name))
    if file is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Image introuvable.")
    # Un fichier de job ne change jamais.
    return Response(
        file.content,
        media_type=file.content_type,
        headers={
            "Cache-Control": "private, max-age=86400, immutable",
            "X-Content-Type-Options": "nosniff",
        },
    )


# ---------------------------------------------------------------------------------------------------------
# Worker du studio


def _worker(x_studio_token: str | None) -> None:
    token = get_settings().studio_worker_token
    # Sans jeton configuré, les routes du worker n'existent pas.
    if not token:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Not Found")
    if not hmac.compare_digest(x_studio_token or "", token):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail="Jeton invalide.")


WorkerToken = Annotated[str | None, Header()]


class ClaimedJob(BaseModel):
    id: uuid.UUID
    event_id: uuid.UUID
    mode: str
    brief: dict[str, Any]
    lease_seconds: int


class Usage(BaseModel):
    llm: int = Field(ge=0)
    images: int = Field(ge=0)


class HeartbeatIn(BaseModel):
    stage: STAGES
    usage: Usage


class StudioFileIn(BaseModel):
    name: str = Field(pattern=r"^[a-z0-9][a-z0-9.-]{0,95}$")
    data: str  # base64


class CompleteIn(BaseModel):
    usage: Usage
    result: dict[str, Any]
    files: list[StudioFileIn] = Field(max_length=MAX_FILES)


class FailIn(BaseModel):
    usage: Usage
    error: str = Field(max_length=500)
    cancelled: bool = False
    result: dict[str, Any] | None = None


def _lease() -> datetime:
    return datetime.now(UTC) + timedelta(seconds=get_settings().studio_lease_seconds)


async def _running(db: DbSession, job_id: uuid.UUID) -> CardStudioJob | None:
    job = await db.get(CardStudioJob, job_id, with_for_update=True)
    return job if job is not None and job.status == "running" else None


@internal.post("/claim", response_model=None)
async def claim(
    db: DbSession, x_studio_token: WorkerToken = None
) -> Response | ClaimedJob:
    """Le plus ancien job en file, pris sous verrou (plusieurs workers ne prennent jamais le même)."""
    _worker(x_studio_token)
    now = datetime.now(UTC)
    # Bail expiré : le worker est tombé. Pas de reprise automatique (appels peut-être facturés).
    await db.execute(
        update(CardStudioJob)
        .where(CardStudioJob.status == "running", CardStudioJob.lease_until < now)
        .values(status="failed", error=INTERRUPTED, finished_at=now)
    )
    job = await db.scalar(
        select(CardStudioJob)
        .where(CardStudioJob.status == "queued")
        .order_by(CardStudioJob.created_at)
        .limit(1)
        .with_for_update(skip_locked=True)
    )
    if job is None:
        await db.commit()
        return Response(status_code=status.HTTP_204_NO_CONTENT)
    job.status = "running"
    job.stage = "directing"
    job.started_at = now
    job.lease_until = _lease()
    await db.commit()
    return ClaimedJob(
        id=job.id,
        event_id=job.event_id,
        mode=job.mode,
        brief=job.brief,
        lease_seconds=get_settings().studio_lease_seconds,
    )


@internal.post("/jobs/{job_id}/heartbeat")
async def heartbeat(
    job_id: uuid.UUID,
    body: HeartbeatIn,
    db: DbSession,
    x_studio_token: WorkerToken = None,
) -> dict[str, bool]:
    """Progression et prolongation du bail. `cancel` : l'organisateur a annulé, ou le job n'est plus à ce
    worker (bail expiré entre-temps) : il doit s'arrêter."""
    _worker(x_studio_token)
    job = await _running(db, job_id)
    if job is None:
        await db.commit()
        return {"cancel": True}
    job.stage = body.stage
    job.usage = body.usage.model_dump()
    job.lease_until = _lease()
    await db.commit()
    return {"cancel": job.cancel_requested}


def _image(file: StudioFileIn) -> tuple[str, bytes]:
    try:
        content = base64.b64decode(file.data, validate=True)
    except (binascii.Error, ValueError):
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"{file.name} : base64 invalide.",
        ) from None
    if len(content) > MAX_FILE_BYTES:
        raise HTTPException(
            status.HTTP_413_CONTENT_TOO_LARGE, detail=f"{file.name} : trop lourd."
        )
    try:
        with Image.open(io.BytesIO(content)) as image:
            content_type = FORMATS.get(image.format or "")
    except (UnidentifiedImageError, OSError):
        content_type = None
    if content_type is None:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"{file.name} : pas une image.",
        )
    return content_type, content


@internal.post("/jobs/{job_id}/complete", status_code=status.HTTP_204_NO_CONTENT)
async def complete(
    job_id: uuid.UUID,
    body: CompleteIn,
    db: DbSession,
    x_studio_token: WorkerToken = None,
) -> None:
    _worker(x_studio_token)
    if len(json.dumps(body.result, separators=(",", ":"))) > MAX_RESULT_BYTES:
        raise HTTPException(
            status.HTTP_413_CONTENT_TOO_LARGE, detail="Résultat trop lourd."
        )
    files = [(f.name, *_image(f)) for f in body.files]
    job = await _running(db, job_id)
    if job is None:
        # Bail perdu (job marqué en échec) : le résultat arrive trop tard.
        await db.commit()
        raise HTTPException(
            status.HTTP_409_CONFLICT, detail="Ce job n'est plus en cours."
        )
    for name, content_type, content in files:
        db.add(
            CardStudioFile(
                job_id=job.id, name=name, content_type=content_type, content=content
            )
        )
    job.status = "cancelled" if job.cancel_requested else "completed"
    job.stage = None
    job.usage = body.usage.model_dump()
    job.result = body.result
    job.lease_until = None
    job.finished_at = datetime.now(UTC)
    await db.commit()


@internal.post("/jobs/{job_id}/fail", status_code=status.HTTP_204_NO_CONTENT)
async def fail(
    job_id: uuid.UUID, body: FailIn, db: DbSession, x_studio_token: WorkerToken = None
) -> None:
    _worker(x_studio_token)
    job = await _running(db, job_id)
    if job is None:
        await db.commit()
        return
    job.status = "cancelled" if body.cancelled or job.cancel_requested else "failed"
    job.stage = None
    job.usage = body.usage.model_dump()
    job.error = None if job.status == "cancelled" else body.error
    job.result = body.result
    job.lease_until = None
    job.finished_at = datetime.now(UTC)
    await db.commit()
