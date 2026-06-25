import logging
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db, async_session
from app.core.dependencies import get_current_user
from app.models.amministratore import Amministratore
from app.models.vapi_config import VapiConfig
from app.schemas.vapi_config import VapiConfigOut, VapiConfigUpdate
from app.models.vapi_config import NotificaLivelloEnum
from app.services import vapi_service

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/vapi", tags=["vapi"])

# ─── Default values for new configs ───

DEFAULT_SYSTEM_PROMPT = vapi_service.DEFAULT_SYSTEM_PROMPT
DEFAULT_FIRST_MESSAGE = (
    "Buongiorno, ha raggiunto il servizio di segnalazione condominiale. "
    "Come posso aiutarla?"
)
DEFAULT_END_CALL_MESSAGE = (
    "Grazie per la chiamata. L'amministratore la contatterà al più presto "
    "se necessario. Arrivederci."
)
DEFAULT_MODEL = "gpt-4.1-mini"


async def sincronizza_phone_number(user_id: uuid.UUID) -> None:
    """Background task: verifica su Vapi se il numero di telefono è cambiato e aggiorna il DB."""
    async with async_session() as db:
        try:
            result = await db.execute(
                select(VapiConfig).where(VapiConfig.amministratore_id == user_id)
            )
            config = result.scalar_one_or_none()
            if not config or not config.vapi_assistant_id:
                return
            phone_number = await vapi_service.get_phone_number_for_assistant(config.vapi_assistant_id)
            if phone_number != config.vapi_phone_number:
                config.vapi_phone_number = phone_number
                await db.commit()
                logger.info(
                    "vapi_phone_number_aggiornato",
                    extra={"user_id": str(user_id), "phone_number": phone_number},
                )
        except Exception as e:
            logger.warning("sync_phone_number_failed", extra={"error": str(e), "user_id": str(user_id)})


async def _get_or_create_config(
    user: Amministratore, db: AsyncSession
) -> VapiConfig:
    """Get the user's VapiConfig, creating one with defaults if it doesn't exist."""
    result = await db.execute(
        select(VapiConfig).where(VapiConfig.amministratore_id == user.id)
    )
    config = result.scalar_one_or_none()

    if config is None:
        config = VapiConfig(
            amministratore_id=user.id,
            system_prompt=DEFAULT_SYSTEM_PROMPT,
            model=DEFAULT_MODEL,
            first_message=DEFAULT_FIRST_MESSAGE,
            end_call_message=DEFAULT_END_CALL_MESSAGE,
            notifica_admin_livello=NotificaLivelloEnum.solo_emergenze,
        )
        db.add(config)
        await db.flush()

    return config


@router.get("/config", response_model=VapiConfigOut)
async def get_vapi_config(
    user: Amministratore = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Restituisce la configurazione Vapi dell'amministratore corrente."""
    config = await _get_or_create_config(user, db)
    return config


@router.put("/config", response_model=VapiConfigOut)
async def update_vapi_config(
    data: VapiConfigUpdate,
    user: Amministratore = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Aggiorna la configurazione Vapi dell'amministratore corrente."""
    config = await _get_or_create_config(user, db)

    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(config, key, value)

    config.aggiornato_at = datetime.now(timezone.utc)
    await db.flush()

    logger.info(
        "vapi_config_updated",
        extra={"admin_id": str(user.id), "fields": list(update_data.keys())},
    )
    return config


@router.post("/sync")
async def sync_vapi_assistant(
    user: Amministratore = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Sincronizza la configurazione dell'assistente Vapi con quella salvata nel database.
    Invia il system prompt, la voce, i tool e le altre impostazioni a Vapi via PATCH API.
    Richiede autenticazione (solo admin può farlo).
    """
    config = await _get_or_create_config(user, db)

    # Build the full Vapi payload from the DB config
    vapi_payload = vapi_service.build_assistant_config(
        system_prompt=config.system_prompt,
        model=config.model,
        first_message=config.first_message,
        end_call_message=config.end_call_message,
        nome_amministratore=user.nome,
    )

    try:
        if config.vapi_assistant_id:
            # Assistant già creato: aggiorna quello esistente
            result = await vapi_service.aggiorna_assistant(config.vapi_assistant_id, vapi_payload)
            created = False
        else:
            # Primo sync: crea un nuovo assistant dedicato a questo admin
            result = await vapi_service.crea_assistant(vapi_payload)
            config.vapi_assistant_id = result["id"]
            config.aggiornato_at = datetime.now(timezone.utc)
            created = True

        # Segna l'admin come configurato (idempotente)
        if not user.vapi_configurato:
            user.vapi_configurato = True

        # Aggiorna il numero di telefono associato all'assistant
        phone_number = await vapi_service.get_phone_number_for_assistant(config.vapi_assistant_id)
        if phone_number != config.vapi_phone_number:
            config.vapi_phone_number = phone_number

        await db.commit()

        logger.info(
            "vapi_assistant_synced",
            extra={
                "assistant_id": result.get("id"),
                "admin_id": str(user.id),
                "is_created": created,
            },
        )
        return {
            "status": "ok",
            "message": "Assistente Vapi creato con successo" if created else "Assistente Vapi sincronizzato con successo",
            "assistant_id": result.get("id"),
            "name": result.get("name"),
        }
    except Exception as e:
        logger.error("vapi_sync_failed", extra={"error": str(e)})
        raise HTTPException(
            status_code=502,
            detail=f"Errore durante la sincronizzazione con Vapi: {str(e)}",
        )
