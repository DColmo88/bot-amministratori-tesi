import uuid
from datetime import datetime, timezone

from typing import Optional, List
from sqlalchemy import String, Text, Boolean, DateTime, ForeignKey, Enum as SAEnum
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
from app.models.conversazione import CategoriaEnum


class Professionista(Base):
    __tablename__ = "professionisti"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    amministratore_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("amministratori.id"), nullable=False,
    )
    nome: Mapped[str] = mapped_column(String(100), nullable=False)
    categoria: Mapped[CategoriaEnum] = mapped_column(
        SAEnum(CategoriaEnum, name="categoria_enum", create_constraint=False),
        nullable=False,
    )
    telefono: Mapped[str] = mapped_column(String(20), nullable=False)
    zona: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    note: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    attivo: Mapped[bool] = mapped_column(Boolean, default=True)
    creato_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
    )

    condomini: Mapped[List["Condominio"]] = relationship(
        secondary="condominio_professionista",
        back_populates="professionisti",
        lazy="selectin"
    )

    @property
    def condomini_ids(self) -> List[uuid.UUID]:
        return [c.id for c in self.condomini] if getattr(self, "condomini", None) is not None else []
