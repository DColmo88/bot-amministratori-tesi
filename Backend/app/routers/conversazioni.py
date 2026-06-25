import math
import uuid
import logging
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.core.dependencies import get_current_user
from app.core.exceptions import NotFoundError, UnprocessableError
from app.models.amministratore import Amministratore
from app.models.conversazione import (
    Conversazione, StatoEnum, UrgenzaEnum, CategoriaEnum,
)
from app.models.condominio import Condominio
from app.models.professionista import Professionista
from app.schemas.conversazione import (
    ConversazioneOut, ConversazioneListResponse, StatoUpdate, AssegnaProfessionista,
    NoteInterneUpdate,
)
from app.services import telnyx_service, pipeline_service

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/conversazioni", tags=["conversazioni"])

# Transizioni di stato ammesse
TRANSIZIONI_AMMESSE: dict[str, list[str]] = {
    "nuovo": ["in_attesa", "assegnato", "chiuso"],
    "in_attesa": ["assegnato", "chiuso"],
    "assegnato": ["chiuso"],
    "chiuso": [],
}


@router.get("", response_model=ConversazioneListResponse)
async def list_conversazioni(
    stato: Optional[StatoEnum] = None,
    urgenza: Optional[UrgenzaEnum] = None,
    categoria: Optional[CategoriaEnum] = None,
    condominio_id: Optional[uuid.UUID] = None,
    emergenza_flag: Optional[bool] = None,
    data_da: Optional[datetime] = None,
    data_a: Optional[datetime] = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    user: Amministratore = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Lista conversazioni con filtri e paginazione."""
    query = select(Conversazione).where(
        Conversazione.amministratore_id == user.id
    )

    if stato is not None:
        query = query.where(Conversazione.stato == stato)
    if urgenza is not None:
        query = query.where(Conversazione.urgenza == urgenza)
    if categoria is not None:
        query = query.where(Conversazione.categoria == categoria)
    if condominio_id is not None:
        query = query.where(Conversazione.condominio_id == condominio_id)
    if emergenza_flag is not None:
        query = query.where(Conversazione.emergenza_flag == emergenza_flag)
    if data_da is not None:
        query = query.where(Conversazione.creato_at >= data_da)
    if data_a is not None:
        query = query.where(Conversazione.creato_at <= data_a)

    # Conta totale
    count_query = select(func.count()).select_from(query.subquery())
    total_result = await db.execute(count_query)
    total = total_result.scalar() or 0

    # Paginazione
    pages = math.ceil(total / page_size) if total > 0 else 1
    offset = (page - 1) * page_size

    result = await db.execute(
        query.order_by(Conversazione.creato_at.desc())
        .offset(offset)
        .limit(page_size)
    )
    items = result.scalars().all()

    return ConversazioneListResponse(
        items=[ConversazioneOut.model_validate(i) for i in items],
        total=total,
        page=page,
        pages=pages,
    )


@router.get("/{conv_id}", response_model=ConversazioneOut)
async def get_conversazione(
    conv_id: uuid.UUID,
    user: Amministratore = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Dettaglio singola conversazione."""
    result = await db.execute(
        select(Conversazione).where(
            Conversazione.id == conv_id,
            Conversazione.amministratore_id == user.id,
        )
    )
    conv = result.scalar_one_or_none()
    if conv is None:
        raise NotFoundError("Conversazione non trovata")
    return ConversazioneOut.model_validate(conv)


@router.patch("/{conv_id}/stato", response_model=ConversazioneOut)
async def update_stato(
    conv_id: uuid.UUID,
    body: StatoUpdate,
    user: Amministratore = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Aggiorna lo stato di una conversazione."""
    result = await db.execute(
        select(Conversazione).where(
            Conversazione.id == conv_id,
            Conversazione.amministratore_id == user.id,
        )
    )
    conv = result.scalar_one_or_none()
    if conv is None:
        raise NotFoundError("Conversazione non trovata")

    stato_attuale = conv.stato.value if isinstance(conv.stato, StatoEnum) else conv.stato
    nuovo_stato = body.stato.value if isinstance(body.stato, StatoEnum) else body.stato

    if nuovo_stato not in TRANSIZIONI_AMMESSE.get(stato_attuale, []):
        raise UnprocessableError(
            f"Transizione da '{stato_attuale}' a '{nuovo_stato}' non ammessa"
        )

    conv.stato = body.stato
    if body.stato == StatoEnum.chiuso:
        conv.chiuso_at = datetime.now(timezone.utc)

    await db.flush()

    logger.info(
        "stato_cambiato",
        extra={
            "conversazione_id": str(conv_id),
            "da": stato_attuale,
            "a": nuovo_stato,
        },
    )

    return ConversazioneOut.model_validate(conv)


@router.post("/{conv_id}/assegna", response_model=ConversazioneOut)
async def assegna_professionista(
    conv_id: uuid.UUID,
    body: AssegnaProfessionista,
    user: Amministratore = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Assegna un professionista a una conversazione."""
    # Verifica conversazione e ownership
    result = await db.execute(
        select(Conversazione).where(
            Conversazione.id == conv_id,
            Conversazione.amministratore_id == user.id,
        )
    )
    conv = result.scalar_one_or_none()
    if conv is None:
        raise NotFoundError("Conversazione non trovata")

    # Verifica professionista e ownership
    prof_result = await db.execute(
        select(Professionista).where(
            Professionista.id == body.professionista_id,
            Professionista.amministratore_id == user.id,
        )
    )
    prof = prof_result.scalar_one_or_none()
    if prof is None:
        raise NotFoundError("Professionista non trovato")

    if not prof.attivo:
        raise UnprocessableError("Il professionista non è attivo")

    # Aggiorna conversazione
    conv.professionista_id = prof.id
    conv.stato = StatoEnum.assegnato
    conv.assegnato_at = datetime.now(timezone.utc)
    await db.flush()

    # Prepara messaggio per il tecnico
    condominio_nome = "Non identificato"
    condominio_indirizzo = "N/A"
    if conv.condominio_id:
        cond_result = await db.execute(
            select(Condominio).where(Condominio.id == conv.condominio_id)
        )
        cond = cond_result.scalar_one_or_none()
        if cond:
            condominio_nome = cond.nome
            condominio_indirizzo = cond.indirizzo

    messaggio = (
        f"Nuova segnalazione assegnata a te.\n"
        f"Condominio: {condominio_nome} — {condominio_indirizzo}\n"
        f"Problema: {conv.descrizione_sintetica or 'N/A'}\n"
        f"Categoria: {conv.categoria or 'N/A'} — Urgenza: {conv.urgenza or 'N/A'}\n"
        f"Contatto: {conv.numero_mittente}\n"
        f"Segnalato: {conv.creato_at.strftime('%d/%m/%Y %H:%M') if conv.creato_at else 'N/A'}"
    )

    # Invia SMS al professionista (non-blocking: l'assegnazione è già avvenuta)
    try:
        await telnyx_service.invia_sms(prof.telefono, messaggio)
    except Exception as sms_exc:
        logger.warning(
            "sms_assegnazione_fallito",
            extra={
                "conversazione_id": str(conv_id),
                "professionista_id": str(prof.id),
                "errore": str(sms_exc),
            },
        )

    logger.info(
        "professionista_assegnato",
        extra={
            "conversazione_id": str(conv_id),
            "professionista_id": str(prof.id),
        },
    )

    return ConversazioneOut.model_validate(conv)


@router.post("/{conv_id}/riprocessa", response_model=ConversazioneOut)
async def riprocessa_conversazione(
    conv_id: uuid.UUID,
    user: Amministratore = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Ri-esegue la classificazione AI su una conversazione con errore pipeline.
    Non re-invia SMS — aggiorna solo i campi AI e azzera errore_pipeline.
    """
    result = await db.execute(
        select(Conversazione).where(
            Conversazione.id == conv_id,
            Conversazione.amministratore_id == user.id,
        )
    )
    conv = result.scalar_one_or_none()
    if conv is None:
        raise NotFoundError("Conversazione non trovata")

    try:
        await pipeline_service.riclassifica(conv_id, db)
    except ValueError as e:
        raise UnprocessableError(str(e))
    except Exception as e:
        logger.error(
            "riprocessa_fallito",
            extra={"conversazione_id": str(conv_id), "errore": str(e)},
        )
        raise HTTPException(status_code=500, detail=f"Riclassificazione fallita: {str(e)}")

    # Ricarica dopo le modifiche della pipeline
    await db.refresh(conv)
    return ConversazioneOut.model_validate(conv)


@router.patch("/{conv_id}/note", response_model=ConversazioneOut)
async def update_note_interne(
    conv_id: uuid.UUID,
    body: NoteInterneUpdate,
    user: Amministratore = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Aggiorna le note interne di una conversazione."""
    result = await db.execute(
        select(Conversazione).where(
            Conversazione.id == conv_id,
            Conversazione.amministratore_id == user.id,
        )
    )
    conv = result.scalar_one_or_none()
    if conv is None:
        raise NotFoundError("Conversazione non trovata")

    conv.note_interne = body.note_interne
    await db.flush()

    return ConversazioneOut.model_validate(conv)
