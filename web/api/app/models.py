"""Tables utilisées par l'API. Le schéma lui-même est créé par les migrations (web/db/migrations)."""

import enum
import uuid
from datetime import date, datetime
from typing import Any, ClassVar

from sqlalchemy import Date, DateTime, Enum, ForeignKey, Numeric, String, Text, func
from sqlalchemy.dialects.postgresql import ARRAY, INET, JSONB, UUID
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    # Toutes les dates de la base sont des timestamptz.
    type_annotation_map: ClassVar[dict[Any, Any]] = {datetime: DateTime(timezone=True)}


class UserRole(enum.StrEnum):
    organizer = "organizer"
    support = "support"
    admin = "admin"


class EventPlan(enum.StrEnum):
    """Offre d'un événement (docs/here-offres-tarifs.md) ; limites dans app/plans.py."""

    gratuit = "gratuit"
    essentiel = "essentiel"
    premium = "premium"
    pro_starter = "pro_starter"
    pro = "pro"


class User(Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID, primary_key=True, server_default=func.gen_random_uuid()
    )
    # Facultatifs pour un compte Google (téléphone demandé après la première connexion).
    phone: Mapped[str | None] = mapped_column(String, unique=True)
    first_name: Mapped[str]
    last_name: Mapped[str]
    email: Mapped[str | None]
    password_hash: Mapped[str | None]
    google_sub: Mapped[str | None] = mapped_column(unique=True)
    organization: Mapped[str | None]  # entreprise, association ou famille
    city: Mapped[str | None]
    country: Mapped[str | None]
    billing_address: Mapped[str | None]
    tax_id: Mapped[str | None]
    role: Mapped[UserRole] = mapped_column(
        Enum(UserRole, name="user_role", create_type=False),
        server_default=UserRole.organizer.value,
    )
    # Relances à la demande : option payante, activée par l'équipe Here! (portail admin).
    on_demand_reminders: Mapped[bool] = mapped_column(server_default="false")
    # Rappel la veille : option payante, activée par l'équipe Here! (portail admin).
    day_before_reminders: Mapped[bool] = mapped_column(server_default="false")
    # Abonnement pro (pro_starter ou pro), actif jusqu'à subscription_until ; activé dans le portail admin.
    subscription_plan: Mapped[EventPlan | None] = mapped_column(
        Enum(EventPlan, name="event_plan", create_type=False)
    )
    subscription_until: Mapped[datetime | None]
    # Création de l'événement gratuit du compte : un seul par compte.
    free_event_at: Mapped[datetime | None]
    # Événements créés avec l'abonnement pendant le mois commencé le month_events_since (quota Pro Starter).
    month_events: Mapped[int] = mapped_column(server_default="0")
    month_events_since: Mapped[date | None]
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(server_default=func.now())

    @property
    def has_password(self) -> bool:
        return self.password_hash is not None

    @property
    def google(self) -> bool:
        return self.google_sub is not None


class Session(Base):
    __tablename__ = "sessions"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID, primary_key=True, server_default=func.gen_random_uuid()
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE")
    )
    token_hash: Mapped[str] = mapped_column(String, unique=True)
    user_agent: Mapped[str | None]
    ip: Mapped[str | None] = mapped_column(INET)
    expires_at: Mapped[datetime]
    revoked_at: Mapped[datetime | None]
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())


class EventType(enum.StrEnum):
    mariage = "mariage"
    dot = "dot"
    bapteme = "bapteme"
    funerailles = "funerailles"
    anniversaire = "anniversaire"
    brunch = "brunch"
    retrouvailles = "retrouvailles"
    reunion = "reunion"
    seminaire = "seminaire"
    concert_prive = "concert_prive"
    festival = "festival"
    autre = "autre"


class EventStatus(enum.StrEnum):
    draft = "draft"
    active = "active"
    done = "done"
    cancelled = "cancelled"


class RsvpStatus(enum.StrEnum):
    pending = "pending"
    confirmed = "confirmed"
    declined = "declined"


class Event(Base):
    __tablename__ = "events"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID, primary_key=True, server_default=func.gen_random_uuid()
    )
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"))
    title: Mapped[str]
    type: Mapped[EventType] = mapped_column(
        Enum(EventType, name="event_type", create_type=False)
    )
    description: Mapped[str | None]
    starts_at: Mapped[datetime]
    duration_minutes: Mapped[int | None]
    location_name: Mapped[str | None]
    location_address: Mapped[str | None]
    latitude: Mapped[float | None] = mapped_column(Numeric(9, 6, asdecimal=False))
    longitude: Mapped[float | None] = mapped_column(Numeric(9, 6, asdecimal=False))
    expected_guests: Mapped[int | None]
    dress_code: Mapped[str] = mapped_column(server_default="Dress code Libre")
    theme: Mapped[
        str | None
    ]  # thème de l'événement (« Nuit à Marrakech »), repris par la carte
    colors: Mapped[list[str]] = mapped_column(
        ARRAY(Text), server_default="{}"
    )  # code couleur, 3 au plus
    rsvp_deadline: Mapped[
        datetime | None
    ]  # date limite de réponse ; None : jusqu'au début
    status: Mapped[EventStatus] = mapped_column(
        Enum(EventStatus, name="event_status", create_type=False),
        server_default=EventStatus.draft.value,
    )
    whatsapp_reminders_enabled: Mapped[bool] = mapped_column(server_default="true")
    call_reminders_enabled: Mapped[bool] = mapped_column(server_default="false")
    day_before_enabled: Mapped[bool] = mapped_column(
        server_default="true"
    )  # si l'option est active
    # « Gérer les entrées et sorties » : entrées enregistrées, « Déjà entré » au 2e scan.
    track_entries: Mapped[bool] = mapped_column(server_default="false")
    # Dates choisies par l'organisateur ; None : calendrier proposé (voir messaging.reminder_dates).
    reminder_dates: Mapped[list[date] | None] = mapped_column(ARRAY(Date))
    plan: Mapped[EventPlan] = mapped_column(
        Enum(EventPlan, name="event_plan", create_type=False),
        server_default=EventPlan.gratuit.value,
    )
    # Devis : limite d'invités relevée par l'équipe ; None : limite de l'offre.
    guest_limit_override: Mapped[int | None]
    ai_generations: Mapped[int] = mapped_column(server_default="0")
    # Invités retirés après l'envoi de leur invitation : toujours comptés dans la limite de l'offre.
    removed_invited: Mapped[int] = mapped_column(server_default="0")
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(server_default=func.now())


class EventCredit(Base):
    """Événement Essentiel ou Premium acheté, ajouté au compte par l'équipe, consommé à la création."""

    __tablename__ = "event_credits"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID, primary_key=True, server_default=func.gen_random_uuid()
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE")
    )
    plan: Mapped[EventPlan] = mapped_column(
        Enum(EventPlan, name="event_plan", create_type=False)
    )
    granted_by: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL")
    )
    note: Mapped[str | None]
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())
    used_at: Mapped[datetime | None]
    event_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("events.id", ondelete="SET NULL")
    )


class PlanChange(Base):
    """Offre activée ou modifiée par l'équipe Here! (portail admin) : historique par compte."""

    __tablename__ = "plan_changes"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID, primary_key=True, server_default=func.gen_random_uuid()
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE")
    )
    event_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("events.id", ondelete="SET NULL")
    )
    staff_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL")
    )
    summary: Mapped[str]
    note: Mapped[str | None]
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())


class GuestCategory(Base):
    __tablename__ = "guest_categories"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID, primary_key=True, server_default=func.gen_random_uuid()
    )
    event_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("events.id", ondelete="CASCADE")
    )
    name: Mapped[str]


class ContactStatus(enum.StrEnum):
    none = "none"
    reminded = "reminded"
    call_scheduled = "call_scheduled"
    unreachable = "unreachable"


class ImportStatus(enum.StrEnum):
    pending = "pending"  # fichier lu, en attente de confirmation
    processing = "processing"
    done = "done"
    failed = "failed"


class GuestImport(Base):
    __tablename__ = "guest_imports"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID, primary_key=True, server_default=func.gen_random_uuid()
    )
    event_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("events.id", ondelete="CASCADE")
    )
    file_name: Mapped[str]
    file_url: Mapped[str | None]
    column_mapping: Mapped[list[dict[str, Any]] | None] = mapped_column(JSONB)
    rows: Mapped[list[dict[str, Any]]] = mapped_column(JSONB, server_default="[]")
    total_rows: Mapped[int] = mapped_column(server_default="0")
    imported_rows: Mapped[int] = mapped_column(server_default="0")
    error_rows: Mapped[int] = mapped_column(server_default="0")
    status: Mapped[ImportStatus] = mapped_column(
        Enum(ImportStatus, name="import_status", create_type=False),
        server_default=ImportStatus.pending.value,
    )
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())


class Guest(Base):
    __tablename__ = "guests"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID, primary_key=True, server_default=func.gen_random_uuid()
    )
    event_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("events.id", ondelete="CASCADE")
    )
    category_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("guest_categories.id"))
    import_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("guest_imports.id", ondelete="SET NULL")
    )
    display_name: Mapped[str]
    last_name: Mapped[str | None]
    first_names: Mapped[str | None]
    phone: Mapped[str | None]
    phone_valid: Mapped[bool] = mapped_column(server_default="false")
    seat: Mapped[str | None]
    seats: Mapped[int] = mapped_column(server_default="1")
    rsvp_status: Mapped[RsvpStatus] = mapped_column(
        Enum(RsvpStatus, name="rsvp_status", create_type=False),
        server_default=RsvpStatus.pending.value,
    )
    responded_at: Mapped[datetime | None]
    attending_seats: Mapped[int | None]
    rsvp_message: Mapped[str | None]
    contact_status: Mapped[ContactStatus] = mapped_column(
        Enum(ContactStatus, name="contact_status", create_type=False),
        server_default=ContactStatus.none.value,
    )
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())


class CardStyle(enum.StrEnum):
    luxe_gold = "luxe_gold"
    boho = "boho"
    minimal = "minimal"
    wax_afro = "wax_afro"
    floral = "floral"


class CardFormat(enum.StrEnum):
    whatsapp_4_5 = "whatsapp_4_5"  # 1080 × 1350 : la carte envoyée aux invités
    story_9_16 = "story_9_16"  # 1080 × 1920
    square_1_1 = "square_1_1"  # 1080 × 1080
    print_a5 = "print_a5"  # 148 × 210 mm, fond perdu 3 mm, 300 dpi


class CardStatus(enum.StrEnum):
    draft = "draft"
    final = "final"


class CardTemplate(Base):
    __tablename__ = "card_templates"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID, primary_key=True, server_default=func.gen_random_uuid()
    )
    code: Mapped[str] = mapped_column(String, unique=True)
    name: Mapped[str]
    default_palette: Mapped[dict[str, str]] = mapped_column(JSONB, server_default="{}")
    owner_user_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE")
    )
    is_active: Mapped[bool] = mapped_column(server_default="true")
    # Types d'événements pour lesquels le modèle est proposé ; vide : tous.
    event_types: Mapped[list[EventType]] = mapped_column(
        ARRAY(Enum(EventType, name="event_type", create_type=False)),
        server_default="{}",
    )
    style: Mapped[CardStyle | None] = mapped_column(
        Enum(CardStyle, name="card_style", create_type=False)
    )
    # Formats, thème, champs et calques ; None : modèle classique (lib/card/render.tsx).
    definition: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(server_default=func.now())


class EventCard(Base):
    __tablename__ = "event_cards"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID, primary_key=True, server_default=func.gen_random_uuid()
    )
    event_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("events.id", ondelete="CASCADE")
    )
    category_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("guest_categories.id", ondelete="CASCADE")
    )
    template_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("card_templates.id"))
    palette: Mapped[dict[str, str]] = mapped_column(JSONB, server_default="{}")
    invitation_text: Mapped[str | None]
    title: Mapped[str | None]  # intitulé de la carte ; None : le nom de l'événement
    # « Mon propre modèle » : mise en page sur le fond importé ; None : carte automatique.
    layout: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    photo_url: Mapped[str | None]
    field_values: Mapped[dict[str, Any]] = mapped_column(JSONB, server_default="{}")
    theme_overrides: Mapped[dict[str, Any]] = mapped_column(JSONB, server_default="{}")
    format: Mapped[CardFormat] = mapped_column(
        Enum(CardFormat, name="card_format", create_type=False),
        server_default=CardFormat.whatsapp_4_5.value,
    )
    status: Mapped[CardStatus] = mapped_column(
        Enum(CardStatus, name="card_status", create_type=False),
        server_default=CardStatus.draft.value,
    )
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(server_default=func.now())


class Invitation(Base):
    __tablename__ = "invitations"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID, primary_key=True, server_default=func.gen_random_uuid()
    )
    guest_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("guests.id", ondelete="CASCADE"), unique=True
    )
    event_card_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("event_cards.id"))
    token: Mapped[str] = mapped_column(String, unique=True)
    image_url: Mapped[str | None]
    sent_at: Mapped[datetime | None]
    opened_at: Mapped[datetime | None]
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())


class ScanLink(Base):
    __tablename__ = "scan_links"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID, primary_key=True, server_default=func.gen_random_uuid()
    )
    event_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("events.id", ondelete="CASCADE")
    )
    label: Mapped[str]
    token: Mapped[str] = mapped_column(String, unique=True)
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())
    expires_at: Mapped[datetime]
    revoked_at: Mapped[datetime | None]


class RegistrationLink(Base):
    """Lien d'inscription d'une catégorie : les personnes qui l'ouvrent demandent à être invitées."""

    __tablename__ = "registration_links"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID, primary_key=True, server_default=func.gen_random_uuid()
    )
    event_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("events.id", ondelete="CASCADE")
    )
    category_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("guest_categories.id"))
    token: Mapped[str] = mapped_column(String, unique=True)
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())
    revoked_at: Mapped[datetime | None]


class RegistrationStatus(enum.StrEnum):
    pending = "pending"
    approved = "approved"
    rejected = "rejected"


class RegistrationRequest(Base):
    """Demande faite avec un lien d'inscription, en attente de la validation de l'organisateur."""

    __tablename__ = "registration_requests"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID, primary_key=True, server_default=func.gen_random_uuid()
    )
    link_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("registration_links.id", ondelete="CASCADE")
    )
    event_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("events.id", ondelete="CASCADE")
    )
    last_name: Mapped[str | None]
    first_names: Mapped[str | None]
    display_name: Mapped[str]
    phone: Mapped[str]
    attending: Mapped[bool]
    seats: Mapped[int] = mapped_column(server_default="1")
    message: Mapped[str | None]
    status: Mapped[RegistrationStatus] = mapped_column(
        Enum(RegistrationStatus, name="registration_status", create_type=False),
        server_default=RegistrationStatus.pending.value,
    )
    guest_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("guests.id", ondelete="SET NULL")
    )
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())
    decided_at: Mapped[datetime | None]


class Checkin(Base):
    __tablename__ = "checkins"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID, primary_key=True, server_default=func.gen_random_uuid()
    )
    invitation_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("invitations.id", ondelete="CASCADE"), unique=True
    )
    scan_link_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("scan_links.id", ondelete="SET NULL")
    )
    seats: Mapped[int] = mapped_column(server_default="1")
    scanned_at: Mapped[datetime] = mapped_column(server_default=func.now())


class MessageKind(enum.StrEnum):
    invitation = "invitation"
    reminder = "reminder"
    day_before = "day_before"  # rappel la veille : la carte et le QR code d'entrée


class MessageStatus(enum.StrEnum):
    scheduled = "scheduled"  # dans la file d'envoi
    sending = "sending"  # pris par le worker
    sent = "sent"  # accepté par WhatsApp
    delivered = "delivered"
    read = "read"
    failed = "failed"
    canceled = "canceled"  # devenu inutile avant l'envoi


class Message(Base):
    __tablename__ = "messages"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID, primary_key=True, server_default=func.gen_random_uuid()
    )
    guest_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("guests.id", ondelete="CASCADE")
    )
    kind: Mapped[MessageKind] = mapped_column(
        Enum(MessageKind, name="message_kind", create_type=False)
    )
    provider_message_id: Mapped[str | None] = mapped_column(String, unique=True)
    whatsapp_id: Mapped[str | None] = mapped_column(String, unique=True)
    poll_provider_message_id: Mapped[str | None] = mapped_column(String, unique=True)
    poll_whatsapp_id: Mapped[str | None] = mapped_column(String, unique=True)
    status: Mapped[MessageStatus] = mapped_column(
        Enum(MessageStatus, name="message_status", create_type=False),
        server_default=MessageStatus.scheduled.value,
    )
    body: Mapped[str | None]
    attempts: Mapped[int] = mapped_column(server_default="0")
    scheduled_at: Mapped[datetime] = mapped_column(server_default=func.now())
    sent_at: Mapped[datetime | None]
    delivered_at: Mapped[datetime | None]
    read_at: Mapped[datetime | None]
    error: Mapped[str | None]
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())


class InboundMessage(Base):
    __tablename__ = "inbound_messages"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID, primary_key=True, server_default=func.gen_random_uuid()
    )
    guest_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("guests.id", ondelete="CASCADE")
    )
    phone: Mapped[str]
    body: Mapped[str]
    whatsapp_id: Mapped[str | None] = mapped_column(String, unique=True)
    received_at: Mapped[datetime] = mapped_column(server_default=func.now())
    handled_at: Mapped[datetime | None]


class CallOutcome(enum.StrEnum):
    confirmed = "confirmed"  # l'invité vient
    declined = "declined"  # il ne vient pas
    no_answer = "no_answer"  # pas de réponse
    wrong_number = "wrong_number"  # mauvais numéro


class Call(Base):
    """Appel de la conseillère, programmé après la dernière relance restée sans réponse."""

    __tablename__ = "calls"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID, primary_key=True, server_default=func.gen_random_uuid()
    )
    guest_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("guests.id", ondelete="CASCADE")
    )
    agent_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL")
    )
    scheduled_at: Mapped[datetime]
    called_at: Mapped[datetime | None]
    outcome: Mapped[CallOutcome | None] = mapped_column(
        Enum(CallOutcome, name="call_outcome", create_type=False)
    )
    notes: Mapped[str | None]
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())


class PlatformSetting(Base):
    """Réglage modifié depuis le portail admin (remplace la variable d'environnement du même nom)."""

    __tablename__ = "platform_settings"

    key: Mapped[str] = mapped_column(primary_key=True)
    value: Mapped[Any] = mapped_column(JSONB)
    updated_at: Mapped[datetime] = mapped_column(server_default=func.now())
    updated_by: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL")
    )


class LoginAttempt(Base):
    """Tentative de connexion (ou de « mot de passe actuel »), pour limiter les essais."""

    __tablename__ = "login_attempts"

    id: Mapped[int] = mapped_column(primary_key=True)
    identifier: Mapped[str]  # téléphone E.164 ou e-mail en minuscules
    ip: Mapped[str | None] = mapped_column(INET)
    succeeded: Mapped[bool]
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())


class OtpPurpose(enum.StrEnum):
    password_reset = "password_reset"


class OtpCode(Base):
    """Code à usage unique envoyé par WhatsApp. Seule son empreinte est gardée."""

    __tablename__ = "otp_codes"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID, primary_key=True, server_default=func.gen_random_uuid()
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE")
    )
    purpose: Mapped[OtpPurpose] = mapped_column(
        Enum(OtpPurpose, name="otp_purpose", create_type=False)
    )
    code_hash: Mapped[str]
    attempts: Mapped[int] = mapped_column(server_default="0")
    expires_at: Mapped[datetime]
    used_at: Mapped[datetime | None]
    ip: Mapped[str | None] = mapped_column(INET)
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())


class SupportStatus(enum.StrEnum):
    assistant = "assistant"  # l'assistant a répondu
    waiting = "waiting"  # transmise à l'équipe
    answered = "answered"  # l'équipe a répondu
    closed = "closed"


class SupportAuthor(enum.StrEnum):
    organizer = "organizer"
    assistant = "assistant"
    staff = "staff"


class SupportConversation(Base):
    """« Une question ? » : discussion d'un organisateur avec l'assistant et l'équipe Here!."""

    __tablename__ = "support_conversations"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID, primary_key=True, server_default=func.gen_random_uuid()
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE")
    )
    status: Mapped[SupportStatus] = mapped_column(
        Enum(SupportStatus, name="support_status", create_type=False),
        server_default=SupportStatus.assistant.value,
    )
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(server_default=func.now())


class SupportMessage(Base):
    __tablename__ = "support_messages"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID, primary_key=True, server_default=func.gen_random_uuid()
    )
    conversation_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("support_conversations.id", ondelete="CASCADE")
    )
    author: Mapped[SupportAuthor] = mapped_column(
        Enum(SupportAuthor, name="support_author", create_type=False)
    )
    staff_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL")
    )
    body: Mapped[str]
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())


class CardAsset(Base):
    """Image d'une carte : fond ou ornement d'un modèle, ou photo ajoutée par l'organisateur.

    Le JSON du modèle la désigne par sa clé ; elle appartient soit au modèle, soit à la carte.
    """

    __tablename__ = "card_assets"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID, primary_key=True, server_default=func.gen_random_uuid()
    )
    template_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("card_templates.id", ondelete="CASCADE")
    )
    event_card_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("event_cards.id", ondelete="CASCADE")
    )
    key: Mapped[str]
    content_type: Mapped[str]
    content: Mapped[bytes]
    width: Mapped[int | None]  # None pour un SVG
    height: Mapped[int | None]
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())


class CardBackground(Base):
    """Fond importé par l'organisateur pour sa carte (JPEG 1080 × 1350)."""

    __tablename__ = "card_backgrounds"

    event_card_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("event_cards.id", ondelete="CASCADE"), primary_key=True
    )
    content: Mapped[bytes]
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())


class CardDesign(Base):
    """Document de l'éditeur de cartes (Creative Engine), pour reprendre l'édition."""

    __tablename__ = "card_designs"

    event_card_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("event_cards.id", ondelete="CASCADE"), primary_key=True
    )
    document_id: Mapped[uuid.UUID] = mapped_column(UUID)
    document: Mapped[dict[str, Any]] = mapped_column(JSONB)
    revision: Mapped[int]
    saved_at: Mapped[datetime] = mapped_column(server_default=func.now())


class CardDesignAsset(Base):
    """Image d'un document de l'éditeur, par empreinte de son contenu (« sha256-<hex> »)."""

    __tablename__ = "card_design_assets"

    event_card_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("event_cards.id", ondelete="CASCADE"), primary_key=True
    )
    key: Mapped[str] = mapped_column(primary_key=True)
    content_type: Mapped[str]
    content: Mapped[bytes]
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())


class CardStudioJob(Base):
    """Job du studio de cartes V2 : créé par l'organisateur, exécuté par le worker du studio (ADR-005)."""

    __tablename__ = "card_studio_jobs"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID, primary_key=True, server_default=func.gen_random_uuid()
    )
    event_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("events.id", ondelete="CASCADE")
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE")
    )
    mode: Mapped[str]
    brief: Mapped[dict[str, Any]] = mapped_column(JSONB)
    status: Mapped[str] = mapped_column(server_default="queued")
    stage: Mapped[str | None]
    cancel_requested: Mapped[bool] = mapped_column(server_default="false")
    lease_until: Mapped[datetime | None]
    usage: Mapped[dict[str, Any]] = mapped_column(
        JSONB, server_default='{"llm": 0, "images": 0}'
    )
    result: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    error: Mapped[str | None]
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())
    started_at: Mapped[datetime | None]
    finished_at: Mapped[datetime | None]


class CardStudioFile(Base):
    """Aperçu ou image générée d'un job du studio."""

    __tablename__ = "card_studio_files"

    job_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("card_studio_jobs.id", ondelete="CASCADE"), primary_key=True
    )
    name: Mapped[str] = mapped_column(primary_key=True)
    content_type: Mapped[str]
    content: Mapped[bytes]
