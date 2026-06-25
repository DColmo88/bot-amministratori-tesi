from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.core.dependencies import get_current_user
from app.core.security import verify_password, hash_password
from app.models.amministratore import Amministratore
from app.schemas.amministratore import AmministratoreOut, AmministratoreUpdate
from app.schemas.auth import PasswordChange

router = APIRouter(prefix="/api/v1/me", tags=["profilo"])


@router.get("", response_model=AmministratoreOut)
async def get_profilo(
    user: Amministratore = Depends(get_current_user),
):
    """Restituisce il profilo dell'amministratore autenticato."""
    return AmministratoreOut.model_validate(user)


@router.put("", response_model=AmministratoreOut)
async def update_profilo(
    body: AmministratoreUpdate,
    user: Amministratore = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Aggiorna nome, telefono e/o nome_studio dell'amministratore."""
    if body.nome is not None:
        user.nome = body.nome
    if body.telefono is not None:
        user.telefono = body.telefono
    if body.nome_studio is not None:
        user.nome_studio = body.nome_studio

    await db.flush()
    return AmministratoreOut.model_validate(user)


@router.post("/password", status_code=200)
async def change_password(
    body: PasswordChange,
    user: Amministratore = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Cambia la password dell'amministratore."""
    if not verify_password(body.password_attuale, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Password attuale non corretta",
        )

    user.hashed_password = hash_password(body.nuova_password)
    await db.flush()
    return {"detail": "Password aggiornata"}


@router.post("/onboarding-complete", response_model=AmministratoreOut)
async def complete_onboarding(
    user: Amministratore = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Segna l'onboarding come completato."""
    user.onboarding_completato = True
    await db.flush()
    return AmministratoreOut.model_validate(user)
