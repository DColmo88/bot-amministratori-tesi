import uuid
from datetime import datetime, timezone

from typing import Optional
from sqlalchemy import String, Text, Boolean, Integer, Numeric, DateTime, ForeignKey, JSON
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class AiLog(Base):
    __tablename__ = "ai_logs"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    conversazione_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        ForeignKey("conversazioni.id"), nullable=True,
    )
    tipo: Mapped[str] = mapped_column(
        String(50), nullable=False, default="classificazione",
        server_default="classificazione",
    )
    prompt_inviato: Mapped[str] = mapped_column(Text, nullable=False)
    risposta_raw: Mapped[str] = mapped_column(Text, nullable=False)
    risposta_parsed: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    modello: Mapped[str] = mapped_column(String(100), nullable=False)
    tokens_input: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    tokens_output: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    costo_stimato_usd: Mapped[Optional[float]] = mapped_column(
        Numeric(10, 6), nullable=True,
    )
    latenza_ms: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    successo: Mapped[bool] = mapped_column(Boolean, nullable=False)
    errore: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    creato_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
    )
