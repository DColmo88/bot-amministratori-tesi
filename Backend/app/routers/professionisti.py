import uuid
from io import BytesIO
from typing import Optional, List

from fastapi import APIRouter, Depends, Query, UploadFile
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.core.dependencies import get_current_user
from app.core.exceptions import NotFoundError, UnprocessableError
from app.models.amministratore import Amministratore
from app.models.professionista import Professionista
from app.models.condominio import Condominio
from app.models.conversazione import CategoriaEnum
from app.schemas.professionista import (
    ProfessionistaCreate, ProfessionistaUpdate, ProfessionistaOut, AttivoToggle,
)
from app.services import excel_service
from app.schemas.bulk_import import (
    ProfessionistaBulkPreviewResponse, BulkInvalidRow,
    ProfessionistaBulkConfirmRequest, BulkConfirmResponse,
)

router = APIRouter(prefix="/api/v1/professionisti", tags=["professionisti"])


@router.get("", response_model=List[ProfessionistaOut])
async def list_professionisti(
    categoria: Optional[CategoriaEnum] = None,
    zona: Optional[str] = None,
    attivo: Optional[bool] = None,
    user: Amministratore = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Lista professionisti con filtri opzionali."""
    query = select(Professionista).where(
        Professionista.amministratore_id == user.id
    )
    if categoria is not None:
        query = query.where(Professionista.categoria == categoria)
    if zona is not None:
        # Escape caratteri speciali LIKE (%, _, \) per evitare wildcard inattesi
        zona_escaped = zona.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        query = query.where(Professionista.zona.ilike(f"%{zona_escaped}%", escape="\\"))
    if attivo is not None:
        query = query.where(Professionista.attivo == attivo)

    result = await db.execute(
        query.options(selectinload(Professionista.condomini)).order_by(Professionista.nome)
    )
    return [ProfessionistaOut.model_validate(p) for p in result.scalars().all()]


@router.get("/template")
async def download_professionisti_template(
    user: Amministratore = Depends(get_current_user),
):
    """Scarica il template Excel per il bulk import dei professionisti."""
    file_bytes = excel_service.generate_professionisti_template()
    return StreamingResponse(
        BytesIO(file_bytes),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=template_professionisti.xlsx"},
    )


@router.post("/bulk-import/preview", response_model=ProfessionistaBulkPreviewResponse)
async def bulk_import_professionisti_preview(
    file: UploadFile,
    user: Amministratore = Depends(get_current_user),
):
    """Parsa un file Excel e restituisce righe valide e invalide senza salvare."""
    if file.size is not None and file.size > 5 * 1024 * 1024:
        raise UnprocessableError("File troppo grande. Dimensione massima: 5 MB.")

    file_bytes = await file.read()
    try:
        valid_dicts, invalid_dicts = excel_service.parse_professionisti_excel(file_bytes)
    except ValueError as e:
        raise UnprocessableError(str(e))

    if not valid_dicts and not invalid_dicts:
        raise UnprocessableError("Il file non contiene righe. Aggiungi almeno un professionista.")

    valid = [ProfessionistaCreate(**d) for d in valid_dicts]
    invalid = [BulkInvalidRow(**d) for d in invalid_dicts]
    return ProfessionistaBulkPreviewResponse(valid=valid, invalid=invalid)


@router.post("/bulk-import/confirm", response_model=BulkConfirmResponse, status_code=201)
async def bulk_import_professionisti_confirm(
    body: ProfessionistaBulkConfirmRequest,
    user: Amministratore = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Crea tutti i professionisti passati in input. Usare solo dopo /preview."""
    if not body.righe:
        raise UnprocessableError("Nessuna riga da importare.")

    for row in body.righe:
        prof = Professionista(
            amministratore_id=user.id,
            nome=row.nome,
            categoria=row.categoria,
            telefono=row.telefono,
            zona=row.zona,
            note=row.note,
        )
        db.add(prof)

    await db.flush()
    return BulkConfirmResponse(importati=len(body.righe))


@router.get("/{prof_id}", response_model=ProfessionistaOut)
async def get_professionista(
    prof_id: uuid.UUID,
    user: Amministratore = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Dettaglio singolo professionista."""
    result = await db.execute(
        select(Professionista)
        .options(selectinload(Professionista.condomini))
        .where(
            Professionista.id == prof_id,
            Professionista.amministratore_id == user.id,
        )
    )
    prof = result.scalar_one_or_none()
    if prof is None:
        raise NotFoundError("Professionista non trovato")
    return ProfessionistaOut.model_validate(prof)


@router.post("", response_model=ProfessionistaOut, status_code=201)
async def create_professionista(
    body: ProfessionistaCreate,
    user: Amministratore = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Crea un nuovo professionista."""
    prof = Professionista(
        amministratore_id=user.id,
        nome=body.nome,
        categoria=body.categoria,
        telefono=body.telefono,
        zona=body.zona,
        note=body.note,
    )
    
    if body.condomini_ids:
        conds_res = await db.execute(
            select(Condominio).where(
                Condominio.id.in_(body.condomini_ids),
                Condominio.amministratore_id == user.id,
            )
        )
        prof.condomini = list(conds_res.scalars().all())

    db.add(prof)
    await db.flush()
    result2 = await db.execute(
        select(Professionista)
        .options(selectinload(Professionista.condomini))
        .where(Professionista.id == prof.id)
    )
    return ProfessionistaOut.model_validate(result2.scalar_one())


@router.put("/{prof_id}", response_model=ProfessionistaOut)
async def update_professionista(
    prof_id: uuid.UUID,
    body: ProfessionistaUpdate,
    user: Amministratore = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Aggiorna un professionista."""
    result = await db.execute(
        select(Professionista)
        .options(selectinload(Professionista.condomini))
        .where(
            Professionista.id == prof_id,
            Professionista.amministratore_id == user.id,
        )
    )
    prof = result.scalar_one_or_none()
    if prof is None:
        raise NotFoundError("Professionista non trovato")

    if body.nome is not None:
        prof.nome = body.nome
    if body.categoria is not None:
        prof.categoria = body.categoria
    if body.telefono is not None:
        prof.telefono = body.telefono
    if body.zona is not None:
        prof.zona = body.zona
    if body.note is not None:
        prof.note = body.note

    if body.condomini_ids is not None:
        conds_res = await db.execute(
            select(Condominio).where(
                Condominio.id.in_(body.condomini_ids),
                Condominio.amministratore_id == user.id,
            )
        )
        prof.condomini = list(conds_res.scalars().all())

    await db.flush()
    return ProfessionistaOut.model_validate(prof)


@router.patch("/{prof_id}/attivo", response_model=ProfessionistaOut)
async def toggle_attivo(
    prof_id: uuid.UUID,
    body: AttivoToggle,
    user: Amministratore = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Attiva/disattiva un professionista."""
    result = await db.execute(
        select(Professionista).where(
            Professionista.id == prof_id,
            Professionista.amministratore_id == user.id,
        )
    )
    prof = result.scalar_one_or_none()
    if prof is None:
        raise NotFoundError("Professionista non trovato")

    prof.attivo = body.attivo
    await db.flush()
    result2 = await db.execute(
        select(Professionista)
        .options(selectinload(Professionista.condomini))
        .where(Professionista.id == prof.id)
    )
    return ProfessionistaOut.model_validate(result2.scalar_one())
