from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.amministratore import Amministratore
from app.schemas.auth import LoginRequest, RegisterRequest, TokenResponse, ForgotPasswordRequest, ResetPasswordRequest
from app.schemas.amministratore import AmministratoreOut
from app.core.security import (
    verify_password, hash_password, create_access_token,
    decode_token_payload, token_remaining_seconds,
    create_password_reset_token, verify_password_reset_token,
)
from app.services.email_service import invia_email_reset_password
from app.core.dependencies import get_current_user
from app.core.limiter import limiter
from app.services.redis_service import aggiungi_token_blacklist
from app.config import settings

import hmac
import logging
from jose import jwt, JWTError
from jose.exceptions import ExpiredSignatureError

from app.models.vapi_config import VapiConfig, NotificaLivelloEnum
from app.routers.vapi_sync import (
    DEFAULT_SYSTEM_PROMPT,
    DEFAULT_FIRST_MESSAGE,
    DEFAULT_END_CALL_MESSAGE,
    DEFAULT_MODEL,
    sincronizza_phone_number,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/auth", tags=["auth"])


def _valida_invite_token(token: str | None) -> str | None:
    """
    Valida il token di invito. Restituisce il vapi_assistant_id estratto dal JWT.
    Solleva HTTPException 403 se il token non è valido o scaduto.
    Solleva HTTPException 422 se il JWT non contiene vapi_assistant_id.
    """
    if not settings.INVITE_SECRET:
        return None  # registrazione aperta in dev

    if not token:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Link di invito non valido o mancante",
        )

    # Tenta decode JWT
    try:
        payload = jwt.decode(token, settings.INVITE_SECRET, algorithms=["HS256"])
        vapi_assistant_id = payload.get("vapi_assistant_id")
        if not vapi_assistant_id:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Il link di invito non contiene un assistant Vapi pre-configurato. Genera il link con --vapi-assistant-id.",
            )
        return vapi_assistant_id
    except ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Link di invito scaduto",
        )
    except JWTError:
        pass  # non è un JWT — prova fallback HMAC

    # Fallback HMAC — non supporta vapi_assistant_id, rifiuta
    if hmac.compare_digest(token, settings.INVITE_SECRET):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Il link di invito (formato legacy) non contiene un assistant Vapi pre-configurato. Genera il link con --vapi-assistant-id.",
        )

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Link di invito non valido o mancante",
    )


@router.post("/register", response_model=AmministratoreOut)
@limiter.limit("5/hour")
async def register(request: Request, body: RegisterRequest, db: AsyncSession = Depends(get_db)):
    """Registra un nuovo amministratore e restituisce i dati dell'utente.
    Se INVITE_SECRET è configurato, richiede invite_token JWT valido (o stringa statica legacy).
    Se il JWT contiene vapi_assistant_id, crea il VapiConfig pre-configurato.
    """
    vapi_assistant_id = _valida_invite_token(body.invite_token)

    # Controlla se l'email esiste già
    result = await db.execute(
        select(Amministratore).where(Amministratore.email == body.email)
    )
    if result.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email già in uso",
        )

    # Crea amministratore
    new_user = Amministratore(
        nome=body.nome,
        email=body.email,
        hashed_password=hash_password(body.password),
        telefono=body.telefono,
    )
    db.add(new_user)
    await db.flush()

    # Se il JWT conteneva un vapi_assistant_id, crea VapiConfig pre-configurato
    if vapi_assistant_id:
        vapi_config = VapiConfig(
            amministratore_id=new_user.id,
            system_prompt=DEFAULT_SYSTEM_PROMPT,
            model=DEFAULT_MODEL,
            first_message=DEFAULT_FIRST_MESSAGE,
            end_call_message=DEFAULT_END_CALL_MESSAGE,
            notifica_admin_livello=NotificaLivelloEnum.solo_emergenze,
            vapi_assistant_id=vapi_assistant_id,
        )
        db.add(vapi_config)
        new_user.vapi_configurato = True
        await db.flush()
        logger.info(
            "auth_register_vapi_preconfigurato",
            extra={"email": new_user.email, "vapi_assistant_id": vapi_assistant_id},
        )

    logger.info("auth_register_successo", extra={"email": new_user.email})
    return AmministratoreOut.model_validate(new_user)


@router.post("/login", response_model=TokenResponse)
@limiter.limit("10/minute")
async def login(request: Request, body: LoginRequest, background_tasks: BackgroundTasks, db: AsyncSession = Depends(get_db)):
    """Autentica un amministratore e restituisce un JWT."""
    result = await db.execute(
        select(Amministratore).where(Amministratore.email == body.email)
    )
    user = result.scalar_one_or_none()

    if user is None or not verify_password(body.password, user.hashed_password):
        logger.warning("auth_login_fallito", extra={"email": body.email})
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Credenziali non valide",
        )

    token = create_access_token(user.id)
    background_tasks.add_task(sincronizza_phone_number, user.id)
    return TokenResponse(access_token=token)


@router.post("/forgot-password", status_code=200)
@limiter.limit("5/hour")
async def forgot_password(request: Request, body: ForgotPasswordRequest, db: AsyncSession = Depends(get_db)):
    """Invia email di reset password. Risponde sempre 200 per evitare user enumeration."""
    result = await db.execute(
        select(Amministratore).where(Amministratore.email == body.email)
    )
    user = result.scalar_one_or_none()

    if user:
        token = create_password_reset_token(user.id, user.hashed_password)
        reset_url = f"{settings.FRONTEND_URL}/reset-password?token={token}"
        await invia_email_reset_password(user.email, user.nome, reset_url)
        logger.info("forgot_password_richiesta", extra={"email": user.email})

    return {"detail": "Se l'email è registrata, riceverai un link per reimpostare la password."}


@router.post("/reset-password", status_code=200)
@limiter.limit("10/hour")
async def reset_password(request: Request, body: ResetPasswordRequest, db: AsyncSession = Depends(get_db)):
    """Valida il token di reset e aggiorna la password."""
    # Decodifica parziale per ottenere l'admin_id senza verificare ancora ph
    from jose import jwt as _jwt, JWTError as _JWTError
    try:
        raw = _jwt.decode(body.token, settings.SECRET_KEY, algorithms=["HS256"])
        admin_id_str = raw.get("sub")
        if not admin_id_str or raw.get("type") != "password_reset":
            raise HTTPException(status_code=400, detail="Token non valido o scaduto")
        import uuid as _uuid
        admin_id = _uuid.UUID(admin_id_str)
    except (_JWTError, ValueError):
        raise HTTPException(status_code=400, detail="Token non valido o scaduto")

    result = await db.execute(select(Amministratore).where(Amministratore.id == admin_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=400, detail="Token non valido o scaduto")

    # Verifica completa incluso il frammento dell'hash (invalida dopo primo uso)
    if verify_password_reset_token(body.token, user.hashed_password) is None:
        raise HTTPException(status_code=400, detail="Token non valido o scaduto")

    user.hashed_password = hash_password(body.nuova_password)
    logger.info("reset_password_completato", extra={"admin_id": str(user.id)})
    return {"detail": "Password aggiornata con successo."}


@router.post("/logout", status_code=200)
async def logout(
    request: Request,
    credentials=Depends(get_current_user),
):
    """Revoca il token JWT corrente aggiungendolo alla blacklist Redis."""
    token = request.headers.get("Authorization", "").removeprefix("Bearer ").strip()
    payload = decode_token_payload(token)
    if payload:
        jti = payload.get("jti")
        ttl = token_remaining_seconds(payload)
        if jti and ttl > 0:
            await aggiungi_token_blacklist(jti, ttl)
    logger.info("auth_logout", extra={"admin_id": str(credentials.id)})
    return {"detail": "Logout effettuato"}
