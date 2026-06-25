import uuid
from datetime import datetime, timezone

from typing import Optional, List
from sqlalchemy import String, Text, Boolean, DateTime, ForeignKey, Index
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Condominio(Base):
    __tablename__ = "condomini"

    id: Mapped[uuid.UUID] = mapped_column(
        primary_key=True, default=uuid.uuid4
    )
    amministratore_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("amministratori.id"), nullable=False
    )
    nome: Mapped[str] = mapped_column(String(200), nullable=False)
    indirizzo: Mapped[str] = mapped_column(String(300), nullable=False)
    
    # Campi utilizzati dall'Assistente Vocale Vapi (Opzionali)
    dotazioni_presenti: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    contatti_professionisti: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    regolamento_sintetico: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    prossima_assemblea: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    info_aggiuntive: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    note: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    attivo: Mapped[bool] = mapped_column(Boolean, default=True)
    creato_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
    )

    professionisti: Mapped[List["Professionista"]] = relationship(
        secondary="condominio_professionista",
        back_populates="condomini",
        lazy="selectin"
    )

    __table_args__ = (
        Index("ix_condomini_amministratore_id", "amministratore_id"),
    )

    @property
    def professionisti_ids(self) -> List[uuid.UUID]:
        return [p.id for p in self.professionisti] if getattr(self, "professionisti", None) is not None else []
