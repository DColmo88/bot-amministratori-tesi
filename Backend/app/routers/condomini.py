import logging
import uuid
from io import BytesIO

from fastapi import APIRouter, Depends, Request, UploadFile
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.core.dependencies import get_current_user
from app.core.exceptions import NotFoundError, UnprocessableError
from app.models.amministratore import Amministratore
from app.models.ai_log import AiLog
from app.models.condominio import Condominio
from app.models.professionista import Professionista
from app.schemas.condominio import (
    CondominioCreate, CondominioUpdate, CondominioOut, CondominioExtraction,
)
from app.services import document_service, ai_extraction_service, excel_service
from app.schemas.bulk_import import (
    CondominioBulkPreviewResponse, BulkInvalidRow,
    CondominioBulkConfirmRequest, BulkConfirmResponse,
)
from app.core.limiter import limiter

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/condomini", tags=["condomini"])


@router.get("", response_model=list[CondominioOut])
async def list_condomini(
    user: Amministratore = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Lista tutti i condomini attivi dell'amministratore."""
    result = await db.execute(
        select(Condominio)
        .options(selectinload(Condominio.professionisti))
        .where(
            Condominio.amministratore_id == user.id,
            Condominio.attivo == True,  # noqa: E712
        ).order_by(Condominio.nome)
    )
    return [CondominioOut.model_validate(c) for c in result.scalars().all()]


@router.post("/extract-from-document", response_model=CondominioExtraction)
@limiter.limit("20/hour")
async def extract_condominio_from_document(
    request: Request,
    file: UploadFile,
    user: Amministratore = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Estrae i campi del condominio da un documento PDF o DOCX tramite AI."""
    # Pre-check dimensione da Content-Length header (prima di caricare tutto in RAM)
    content_type = file.content_type or ""
    if file.size is not None and file.size > document_service.MAX_FILE_SIZE_BYTES:
        raise UnprocessableError("File troppo grande. Dimensione massima: 10 MB.")

    file_bytes = await file.read()
    try:
        document_service.validate_file(content_type, len(file_bytes))
    except ValueError as e:
        raise UnprocessableError(str(e))

    # Estrai testo dal documento
    try:
        text = document_service.extract_text(file_bytes, content_type)
    except Exception:
        raise UnprocessableError("Documento protetto da password o non leggibile.")

    if len(text.strip()) < 50:
        raise UnprocessableError("Documento vuoto o non leggibile.")

    # Invia a GPT-4o per estrazione campi
    result = await ai_extraction_service.estrai_campi_condominio(text)

    meta = result.pop("_meta", {})

    # Salva AiLog per tracciamento costi
    ai_log = AiLog(
        conversazione_id=None,
        tipo="estrazione_documento",
        prompt_inviato=meta.get("prompt", ""),
        risposta_raw=meta.get("raw_response", ""),
        risposta_parsed=result,
        modello=meta.get("model", ""),
        tokens_input=meta.get("tokens_input"),
        tokens_output=meta.get("tokens_output"),
        costo_stimato_usd=meta.get("costo_stimato_usd"),
        latenza_ms=meta.get("latenza_ms"),
        successo=meta.get("successo", False),
        errore=meta.get("errore"),
    )
    db.add(ai_log)
    await db.flush()

    if not meta.get("successo"):
        logger.error("AI extraction failed", extra={"errore": meta.get("errore")})
        raise UnprocessableError("Errore nell'analisi AI del documento. Riprovare.")

    return CondominioExtraction(**result)


@router.get("/template")
async def download_condomini_template(
    user: Amministratore = Depends(get_current_user),
):
    """Scarica il template Excel per il bulk import dei condomini."""
    file_bytes = excel_service.generate_condomini_template()
    return StreamingResponse(
        BytesIO(file_bytes),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=template_condomini.xlsx"},
    )


@router.post("/bulk-import/preview", response_model=CondominioBulkPreviewResponse)
async def bulk_import_condomini_preview(
    file: UploadFile,
    user: Amministratore = Depends(get_current_user),
):
    """Parsa un file Excel e restituisce righe valide e invalide senza salvare."""
    if file.size is not None and file.size > 5 * 1024 * 1024:
        raise UnprocessableError("File troppo grande. Dimensione massima: 5 MB.")

    file_bytes = await file.read()
    try:
        valid_dicts, invalid_dicts = excel_service.parse_condomini_excel(file_bytes)
    except ValueError as e:
        raise UnprocessableError(str(e))

    if not valid_dicts and not invalid_dicts:
        raise UnprocessableError("Il file non contiene righe. Aggiungi almeno un condominio.")

    valid = [CondominioCreate(**d) for d in valid_dicts]
    invalid = [BulkInvalidRow(**d) for d in invalid_dicts]
    return CondominioBulkPreviewResponse(valid=valid, invalid=invalid)


@router.post("/bulk-import/confirm", response_model=BulkConfirmResponse, status_code=201)
async def bulk_import_condomini_confirm(
    body: CondominioBulkConfirmRequest,
    user: Amministratore = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Crea tutti i condomini passati in input. Usare solo dopo /preview."""
    if not body.righe:
        raise UnprocessableError("Nessuna riga da importare.")

    for row in body.righe:
        cond = Condominio(
            amministratore_id=user.id,
            nome=row.nome,
            indirizzo=row.indirizzo,
            note=row.note,
            dotazioni_presenti=row.dotazioni_presenti,
            regolamento_sintetico=row.regolamento_sintetico,
            prossima_assemblea=row.prossima_assemblea,
        )
        db.add(cond)

    await db.flush()
    return BulkConfirmResponse(importati=len(body.righe))


@router.get("/{cond_id}", response_model=CondominioOut)
async def get_condominio(
    cond_id: uuid.UUID,
    user: Amministratore = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Dettaglio singolo condominio."""
    result = await db.execute(
        select(Condominio)
        .options(selectinload(Condominio.professionisti))
        .where(
            Condominio.id == cond_id,
            Condominio.amministratore_id == user.id,
        )
    )
    cond = result.scalar_one_or_none()
    if cond is None:
        raise NotFoundError("Condominio non trovato")
    return CondominioOut.model_validate(cond)


@router.post("", response_model=CondominioOut, status_code=201)
async def create_condominio(
    body: CondominioCreate,
    user: Amministratore = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Crea un nuovo condominio."""
    cond = Condominio(
        amministratore_id=user.id,
        nome=body.nome,
        indirizzo=body.indirizzo,
        note=body.note,
        dotazioni_presenti=body.dotazioni_presenti,
        contatti_professionisti=body.contatti_professionisti,
        regolamento_sintetico=body.regolamento_sintetico,
        prossima_assemblea=body.prossima_assemblea,
        info_aggiuntive=body.info_aggiuntive,
    )
    
    if body.professionisti_ids:
        profs_res = await db.execute(
            select(Professionista).where(
                Professionista.id.in_(body.professionisti_ids),
                Professionista.amministratore_id == user.id,
            )
        )
        cond.professionisti = list(profs_res.scalars().all())

    db.add(cond)
    await db.flush()

    # Re-fetch with eager loading to avoid MissingGreenlet on M2M
    result = await db.execute(
        select(Condominio)
        .options(selectinload(Condominio.professionisti))
        .where(Condominio.id == cond.id)
    )
    cond = result.scalar_one()
    return CondominioOut.model_validate(cond)


@router.put("/{cond_id}", response_model=CondominioOut)
async def update_condominio(
    cond_id: uuid.UUID,
    body: CondominioUpdate,
    user: Amministratore = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Aggiorna un condominio."""
    result = await db.execute(
        select(Condominio)
        .options(selectinload(Condominio.professionisti))
        .where(
            Condominio.id == cond_id,
            Condominio.amministratore_id == user.id,
        )
    )
    cond = result.scalar_one_or_none()
    if cond is None:
        raise NotFoundError("Condominio non trovato")

    if body.nome is not None:
        cond.nome = body.nome
    if body.indirizzo is not None:
        cond.indirizzo = body.indirizzo
    if body.note is not None:
        cond.note = body.note
        
    # Vapi config fields
    if body.dotazioni_presenti is not None:
        cond.dotazioni_presenti = body.dotazioni_presenti
    if body.contatti_professionisti is not None:
        cond.contatti_professionisti = body.contatti_professionisti
    if body.regolamento_sintetico is not None:
        cond.regolamento_sintetico = body.regolamento_sintetico
    if body.prossima_assemblea is not None:
        cond.prossima_assemblea = body.prossima_assemblea
    if body.info_aggiuntive is not None:
        cond.info_aggiuntive = body.info_aggiuntive

    # M2M relationship
    if body.professionisti_ids is not None:
        profs_res = await db.execute(
            select(Professionista).where(
                Professionista.id.in_(body.professionisti_ids),
                Professionista.amministratore_id == user.id,
            )
        )
        cond.professionisti = list(profs_res.scalars().all())

    await db.flush()
    return CondominioOut.model_validate(cond)


@router.delete("/{cond_id}", status_code=200)
async def delete_condominio(
    cond_id: uuid.UUID,
    user: Amministratore = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Soft delete: disattiva un condominio."""
    result = await db.execute(
        select(Condominio).where(
            Condominio.id == cond_id,
            Condominio.amministratore_id == user.id,
        )
    )
    cond = result.scalar_one_or_none()
    if cond is None:
        raise NotFoundError("Condominio non trovato")

    cond.attivo = False
    await db.flush()
    return {"detail": "Condominio disattivato"}
