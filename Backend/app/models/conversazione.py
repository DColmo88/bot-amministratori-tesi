import enum
import uuid
from datetime import datetime, timezone

from typing import Optional
from sqlalchemy import (
    String, Text, Boolean, DateTime, ForeignKey, Index, Enum as SAEnum,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


# --------------- Enums ---------------

class CategoriaEnum(str, enum.Enum):
    idraulico = "idraulico"
    elettrico = "elettrico"
    ascensore = "ascensore"
    struttura = "struttura"
    riscaldamento = "riscaldamento"
    amministrativo = "amministrativo"
    altro = "altro"


class UrgenzaEnum(str, enum.Enum):
    bassa = "bassa"
    media = "media"
    alta = "alta"
    emergenza = "emergenza"


class AreaFisicaEnum(str, enum.Enum):
    ascensore = "ascensore"
    tetto = "tetto"
    cortile = "cortile"
    scala = "scala"
    garage = "garage"
    appartamento = "appartamento"
    impianto_comune = "impianto_comune"
    altro = "altro"


class StatoEnum(str, enum.Enum):
    nuovo = "nuovo"
    in_attesa = "in_attesa"
    assegnato = "assegnato"
    chiuso = "chiuso"


class CanaleEnum(str, enum.Enum):
    whatsapp = "whatsapp"
    telefono = "telefono"


# --------------- Model ---------------

class Conversazione(Base):
    __tablename__ = "conversazioni"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    amministratore_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("amministratori.id"), nullable=False,
    )
    condominio_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        ForeignKey("condomini.id"), nullable=True,
    )
    canale: Mapped[CanaleEnum] = mapped_column(
        SAEnum(CanaleEnum, name="canale_enum", create_constraint=True),
        nullable=False,
    )
    numero_mittente: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)

    # Testi
    testo_originale: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    trascrizione: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    vapi_call_id: Mapped[Optional[str]] = mapped_column(
        String(200), unique=True, nullable=True,
    )

    # Classificazione AI
    categoria: Mapped[Optional[CategoriaEnum]] = mapped_column(
        SAEnum(CategoriaEnum, name="categoria_enum", create_constraint=True),
        nullable=True,
    )
    urgenza: Mapped[Optional[UrgenzaEnum]] = mapped_column(
        SAEnum(UrgenzaEnum, name="urgenza_enum", create_constraint=True),
        nullable=True,
    )
    area_fisica: Mapped[Optional[AreaFisicaEnum]] = mapped_column(
        SAEnum(AreaFisicaEnum, name="area_fisica_enum", create_constraint=True),
        nullable=True,
    )
    descrizione_sintetica: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    richiede_intervento: Mapped[Optional[bool]] = mapped_column(Boolean, nullable=True)
    emergenza_flag: Mapped[bool] = mapped_column(Boolean, default=False)

    # Stato & assegnazione
    stato: Mapped[StatoEnum] = mapped_column(
        SAEnum(StatoEnum, name="stato_enum", create_constraint=True),
        default=StatoEnum.nuovo,
    )
    professionista_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        ForeignKey("professionisti.id"), nullable=True,
    )
    assegnato_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True,
    )
    chiuso_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True,
    )

    # Idempotenza
    message_id_esterno: Mapped[Optional[str]] = mapped_column(
        String(200), unique=True, nullable=True,
    )

    ai_elaborato: Mapped[bool] = mapped_column(Boolean, default=False)

    # Errori pipeline — set se la classificazione AI o le notifiche falliscono
    errore_pipeline: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    notifica_inviata: Mapped[Optional[bool]] = mapped_column(Boolean, nullable=True)
    notifica_admin_inviata: Mapped[Optional[bool]] = mapped_column(Boolean, nullable=True)
    notifica_professionista_inviata: Mapped[Optional[bool]] = mapped_column(Boolean, nullable=True)

    # Note interne dell'amministratore
    note_interne: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # Timestamps
    creato_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
    )
    aggiornato_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=True,
    )

    __table_args__ = (
        Index("ix_conversazioni_amministratore_id", "amministratore_id"),
        Index("ix_conversazioni_condominio_id", "condominio_id"),
        Index("ix_conversazioni_stato", "stato"),
        Index("ix_conversazioni_urgenza", "urgenza"),
        Index("ix_conversazioni_emergenza_flag", "emergenza_flag"),
        Index("ix_conversazioni_creato_at", "creato_at"),
        Index("ix_conversazioni_numero_mittente", "numero_mittente"),
    )
