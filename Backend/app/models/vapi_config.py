import enum
import uuid
from datetime import datetime, timezone

from typing import Optional
from sqlalchemy import String, Text, DateTime, ForeignKey, Index, Enum as SAEnum
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class NotificaLivelloEnum(str, enum.Enum):
    disabilitato = "disabilitato"
    solo_emergenze = "solo_emergenze"
    alta_e_emergenze = "alta_e_emergenze"
    tutte = "tutte"


class VapiConfig(Base):
    __tablename__ = "vapi_configs"

    id: Mapped[uuid.UUID] = mapped_column(
        primary_key=True, default=uuid.uuid4
    )
    amministratore_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("amministratori.id"), nullable=False, unique=True
    )
    system_prompt: Mapped[str] = mapped_column(Text, nullable=False)
    numero_emergenze: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    model: Mapped[str] = mapped_column(String(100), nullable=False, default="gpt-4.1-mini")
    first_message: Mapped[str] = mapped_column(Text, nullable=False)
    end_call_message: Mapped[str] = mapped_column(Text, nullable=False)
    notifica_admin_livello: Mapped[NotificaLivelloEnum] = mapped_column(
        SAEnum(NotificaLivelloEnum, name="notifica_livello_enum", create_constraint=True),
        nullable=False,
        default=NotificaLivelloEnum.solo_emergenze,
    )
    vapi_assistant_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    vapi_phone_number: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    aggiornato_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    creato_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
    )

    __table_args__ = (
        Index("ix_vapi_configs_amministratore_id", "amministratore_id"),
    )
