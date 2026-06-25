import logging
import time
from typing import Optional

from fastapi import APIRouter, Request, HTTPException, BackgroundTasks, Depends
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.amministratore import Amministratore
from app.models.conversazione import Conversazione, CanaleEnum
from app.models.vapi_config import VapiConfig
from app.services import vapi_service, pipeline_service, notifica_service
from app.utils.text_utils import match_condominio, normalizza_numero_mittente
from app.core.limiter import limiter

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/webhook/vapi", tags=["webhook-vapi"])


async def _get_admin_from_call(call_info: dict, db: AsyncSession) -> Optional["Amministratore"]:
    """
    Identifica l'amministratore proprietario della chiamata.
    Prima cerca tramite assistantId del payload (multi-admin).
    Se non trovato, cade back al primo admin (legacy single-admin).
    """
    assistant_id = call_info.get("assistantId", "")
    if assistant_id:
        result = await db.execute(
            select(Amministratore)
            .join(VapiConfig, VapiConfig.amministratore_id == Amministratore.id)
            .where(VapiConfig.vapi_assistant_id == assistant_id)
        )
        admin = result.scalar_one_or_none()
        if admin:
            return admin

    # Fallback legacy: primo admin disponibile
    result = await db.execute(select(Amministratore).limit(1))
    return result.scalar_one_or_none()


def _validate_vapi_secret(request: Request) -> None:
    """Valida l'header x-vapi-secret."""
    secret = request.headers.get("x-vapi-secret")
    if not vapi_service.valida_webhook_secret(secret):
        raise HTTPException(status_code=403, detail="Vapi secret non valido")


@router.post("/tool-call")
@limiter.limit("120/minute")
async def vapi_tool_call(
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """
    Riceve tool call dall'assistant Vapi durante una chiamata attiva.
    Deve rispondere entro ~10 secondi.
    Gestisce il tool 'salva_segnalazione'.
    """
    _validate_vapi_secret(request)

    payload = await request.json()

    message = payload.get("message", {})
    call_info = message.get("call", {})
    vapi_call_id = call_info.get("id", "")
    customer = call_info.get("customer", {})
    numero_mittente = normalizza_numero_mittente(customer.get("number", "")) or None

    tool_call_list = message.get("toolCallList", [])
    if not tool_call_list:
        return {"results": []}

    admin = await _get_admin_from_call(call_info, db)
    if admin is None:
        logger.error("webhook_vapi_tool_call: nessun amministratore trovato")
        return {"results": [{"toolCallId": "", "result": "Errore interno: amministratore non trovato."}]}

    logger.info(
        "webhook_vapi_tool_call",
        extra={"vapi_call_id": vapi_call_id, "numero_mittente": numero_mittente, "admin_id": str(admin.id)},
    )

    endpoint_start = time.monotonic()

    results = []
    for tool_call in tool_call_list:
        tool_call_id = tool_call.get("id", "")

        # Vapi sends tool calls in nested format: {function: {name, arguments}}
        # Support both flat (legacy) and nested (current) formats
        fn = tool_call.get("function", {})
        tool_name = fn.get("name", "") or tool_call.get("name", "")
        params = fn.get("arguments", {}) or tool_call.get("parameters", {})

        tool_start = time.monotonic()

        if tool_name == "cerca_condominio":
            result_text = await _handle_cerca_condominio(
                vapi_call_id=vapi_call_id,
                numero_mittente=numero_mittente,
                params=params,
                admin=admin,
                db=db,
            )
            results.append({
                "toolCallId": tool_call_id,
                "result": result_text,
            })
        elif tool_name == "salva_segnalazione":
            result_text = await _handle_salva_segnalazione(
                vapi_call_id=vapi_call_id,
                numero_mittente=numero_mittente,
                params=params,
                admin=admin,
                db=db,
            )
            results.append({
                "toolCallId": tool_call_id,
                "result": result_text,
            })
        else:
            results.append({
                "toolCallId": tool_call_id,
                "result": f"Tool '{tool_name}' non riconosciuto.",
            })

        tool_elapsed_ms = int((time.monotonic() - tool_start) * 1000)
        logger.info(
            "tool_call_completato",
            extra={
                "vapi_call_id": vapi_call_id,
                "tool_name": tool_name,
                "durata_ms": tool_elapsed_ms,
            },
        )

    total_elapsed_ms = int((time.monotonic() - endpoint_start) * 1000)
    logger.info(
        "tool_call_endpoint_completato",
        extra={
            "vapi_call_id": vapi_call_id,
            "num_tools": len(tool_call_list),
            "durata_totale_ms": total_elapsed_ms,
        },
    )

    return {"results": results}


async def _handle_cerca_condominio(
    vapi_call_id: str,
    numero_mittente: str,
    params: dict,
    admin: Amministratore,
    db: AsyncSession,
) -> str:
    """
    Gestisce il tool 'cerca_condominio' da Vapi.
    Cerca le informazioni del condominio nel database tramite nome o indirizzo.
    Restituisce la "Scheda" del condominio formattata per Vapi.
    """
    from app.models.condominio import Condominio

    ricerca = params.get("ricerca", "")

    logger.info(
        "cerca_condominio_richiesta",
        extra={"vapi_call_id": vapi_call_id, "ricerca": ricerca},
    )

    # Usa la logica centralizzata per tentare l'identificazione
    # Forziamo condominio_nome = ricerca per usare il fuzzy match
    condominio_id = await match_condominio(
        condominio_nome=ricerca,
        numero_mittente=numero_mittente,
        amministratore_id=admin.id,
        db=db,
    )

    logger.info(
        "cerca_condominio_risultato",
        extra={"ricerca": ricerca, "condominio_id": str(condominio_id) if condominio_id else None},
    )

    if not condominio_id:
        return (
            "Condominio non trovato nel database. Questa è un'informazione CRITICA: "
            "per favore chiedi al cliente di confermare il nome esatto o l'indirizzo "
            "e chiama nuovamente questo tool."
        )

    # Estraiamo i dati del condominio e creiamo la scheda text-only
    result = await db.execute(
        select(Condominio)
        .options(selectinload(Condominio.professionisti))
        .where(Condominio.id == condominio_id)
    )
    cond = result.scalar_one_or_none()
    
    if not cond:
        return "Condominio non trovato nel database."

    # Associamo la conversazione a questo condominio (visto che lo abbiamo individuato in tempo reale)
    try:
        conv_result = await db.execute(
            select(Conversazione).where(Conversazione.vapi_call_id == vapi_call_id)
        )
        conv = conv_result.scalar_one_or_none()
        if conv and conv.condominio_id is None:
            conv.condominio_id = cond.id
            await db.commit()
    except Exception as e:
        logger.error(f"Errore aggiornamento conversazione in cerca_condominio: {e}")

    _categoria_label = {
        "idraulico": "Idraulico",
        "elettrico": "Elettricista",
        "ascensore": "Ascensore/Montascale",
        "struttura": "Struttura/Edilizia",
        "riscaldamento": "Riscaldamento/Termoidraulico",
        "amministrativo": "Amministrativo",
        "altro": "Altro",
    }

    # Costruiamo i contatti unendo eventuali note custom globali con quelli assegnati
    prof_list = []
    if getattr(cond, "professionisti", None):
        for p in cond.professionisti:
            cat_label = _categoria_label.get(str(p.categoria).split(".")[-1], str(p.categoria))
            zona = f", Zona: {p.zona}" if p.zona else ""
            note = f" — {p.note}" if p.note else ""
            prof_list.append(f"- {p.nome} | Specializzazione: {cat_label} | Tel: {p.telefono}{zona}{note}")
    prof_text = "\n".join(prof_list) if prof_list else "Nessun contatto"

    if cond.contatti_professionisti:
        prof_text += f"\nNote aggiuntive sui contatti: {cond.contatti_professionisti}"

    # Costruiamo la scheda per l'AI
    scheda = (
        f"## SCHEDA CONDOMINIO TROVATA\n"
        f"Nome: {cond.nome}\n"
        f"Indirizzo: {cond.indirizzo or 'Nessun indirizzo specificato.'}\n\n"
        f"**Dotazioni presenti:**\n{cond.dotazioni_presenti or 'Nessuna specifica'}\n\n"
        f"**Contatti professionisti:**\n{prof_text}\n\n"
        f"**Regolamento condominiale (sintesi):**\n{cond.regolamento_sintetico or 'Nessuna indicazione'}\n\n"
        f"**Prossima assemblea:**\n{cond.prossima_assemblea or 'Nessuna assemblea in programma'}\n\n"
        f"**Info aggiuntive:**\n{cond.info_aggiuntive or 'Nessuna info aggiuntiva'}\n\n"
        "Istruzione: Da questo momento, usa SOLTANTO QUESTE informazioni per identificare le "
        "regole e i professionisti validi per assistere il cliente. Non inviare altre richieste di "
        "cerca_condominio per il resto della chiamata."
    )
    return scheda


async def _handle_salva_segnalazione(
    vapi_call_id: str,
    numero_mittente: str,
    params: dict,
    admin: Amministratore,
    db: AsyncSession,
) -> str:
    """Gestisce il tool 'salva_segnalazione' da Vapi."""
    condominio_nome = params.get("condominio_nome")
    descrizione = params.get("descrizione", "")
    urgenza_percepita = params.get("urgenza_percepita", "media")

    logger.info(
        "salva_segnalazione_richiesta",
        extra={
            "vapi_call_id": vapi_call_id,
            "urgenza": urgenza_percepita,
            "descrizione": descrizione[:100],
        },
    )

    # Tenta match condominio
    condominio_id = await match_condominio(
        condominio_nome=condominio_nome,
        numero_mittente=numero_mittente,
        amministratore_id=admin.id,
        db=db,
    )

    # Crea record Conversazione
    conv = Conversazione(
        amministratore_id=admin.id,
        canale=CanaleEnum.telefono,
        numero_mittente=numero_mittente,
        vapi_call_id=vapi_call_id,
        descrizione_sintetica=descrizione[:200] if descrizione else None,
        condominio_id=condominio_id,
    )
    db.add(conv)
    await db.flush()

    # Risposta urgente vs normale (la notifica SMS parte dalla pipeline post-chiamata)
    if urgenza_percepita == "emergenza":
        return (
            "Segnalazione di EMERGENZA registrata. L'amministratore verrà "
            "contattato immediatamente. Rimanga raggiungibile al telefono."
        )
    return "Segnalazione registrata correttamente."


@router.post("/events")
@limiter.limit("120/minute")
async def vapi_events(
    request: Request,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
):
    """
    Riceve tutti gli eventi Vapi: call-started, end-of-call-report, ecc.
    Risponde sempre HTTP 200 senza body.
    L'elaborazione avviene in BackgroundTasks.
    """
    _validate_vapi_secret(request)

    payload = await request.json()
    message = payload.get("message", {})
    event_type = message.get("type", "")

    # Ignora tutti gli eventi tranne end-of-call-report
    if event_type != "end-of-call-report":
        return {}

    call_info = message.get("call", {})
    vapi_call_id = call_info.get("id", "")
    # Vapi può mettere la trascrizione in message.transcript oppure in message.artifact.transcript
    transcript = (
        message.get("transcript")
        or message.get("artifact", {}).get("transcript")
        or ""
    )

    logger.info(
        "webhook_vapi_end_of_call",
        extra={"vapi_call_id": vapi_call_id},
    )

    # Recupera o crea il record Conversazione (gestione race condition)
    result = await db.execute(
        select(Conversazione).where(Conversazione.vapi_call_id == vapi_call_id)
    )
    conv = result.scalar_one_or_none()

    if conv is None:
        # end-of-call-report arrivato prima del tool-call → crea il record
        admin = await _get_admin_from_call(call_info, db)
        if admin is None:
            logger.error("Nessun amministratore trovato per end-of-call-report")
            return {}

        customer = call_info.get("customer", {})
        numero_mittente = normalizza_numero_mittente(customer.get("number", "")) or None

        conv = Conversazione(
            amministratore_id=admin.id,
            canale=CanaleEnum.telefono,
            numero_mittente=numero_mittente,
            vapi_call_id=vapi_call_id,
            trascrizione=transcript,
        )
        db.add(conv)
        try:
            await db.flush()
        except IntegrityError:
            # salva_segnalazione ha già creato il record in una richiesta concorrente
            await db.rollback()
            result = await db.execute(
                select(Conversazione).where(Conversazione.vapi_call_id == vapi_call_id)
            )
            conv = result.scalar_one_or_none()
            if conv is None:
                logger.error("Race condition webhook: record non trovato dopo IntegrityError", extra={"vapi_call_id": vapi_call_id})
                return {}
            conv.trascrizione = transcript
            await db.flush()
    else:
        conv.trascrizione = transcript
        await db.flush()

    conv_id = conv.id

    # Commit esplicito prima di avviare la pipeline: i background task in FastAPI
    # girano prima che get_db() faccia il commit automatico, quindi senza questo
    # la pipeline leggerebbe conv.trascrizione ancora NULL dalla propria sessione.
    await db.commit()

    # Pipeline AI in background
    async def run_pipeline():
        from app.database import async_session
        async with async_session() as session:
            await pipeline_service.elabora(conv_id, session)

    background_tasks.add_task(run_pipeline)

    return {}
