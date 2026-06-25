import time
import uuid
import logging

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.amministratore import Amministratore
from app.models.conversazione import Conversazione
from app.models.ai_log import AiLog
from app.models.vapi_config import VapiConfig
from app.services import ai_service, notifica_service
from app.utils.text_utils import normalizza, match_condominio

logger = logging.getLogger(__name__)


async def elabora(conversazione_id: uuid.UUID, db: AsyncSession) -> None:
    """
    Pipeline AI completa — identica per WhatsApp e telefono.
    1. Carica conversazione
    2. Determina testo (testo_originale per WhatsApp, trascrizione per telefono)
    3. Normalizza
    4. Classifica con AI → in caso di errore salva errore_pipeline e termina
    5. Match condominio
    6. Aggiorna Conversazione
    7. Salva ai_log
    8. Notifica admin e/o professionista → traccia esito in notifica_inviata
    Mai propagare eccezioni.
    """
    try:
        pipeline_start = time.monotonic()
        logger.info("pipeline_avviata", extra={"conversazione_id": str(conversazione_id)})

        # 1. Carica conversazione
        result = await db.execute(
            select(Conversazione).where(Conversazione.id == conversazione_id)
        )
        conv = result.scalar_one_or_none()
        if conv is None:
            logger.error(
                "pipeline_fallita",
                extra={
                    "conversazione_id": str(conversazione_id),
                    "errore": "Conversazione non trovata",
                },
            )
            return

        # 2. Determina testo (trascrizione della chiamata vocale)
        testo = conv.trascrizione

        if not testo:
            logger.warning(
                "pipeline_fallita",
                extra={
                    "conversazione_id": str(conversazione_id),
                    "errore": "Testo vuoto",
                },
            )
            conv.errore_pipeline = "Testo non disponibile: trascrizione vuota"
            await db.commit()
            return

        # 3. Normalizza
        testo_normalizzato = normalizza(testo)

        # 4. Classifica con AI — errore bloccante
        try:
            risultato = await ai_service.classifica(testo_normalizzato)
        except Exception as ai_exc:
            logger.error(
                "pipeline_classificazione_fallita",
                extra={
                    "conversazione_id": str(conversazione_id),
                    "errore": str(ai_exc),
                },
            )
            conv.errore_pipeline = f"Classificazione AI non riuscita: {str(ai_exc)[:200]}"
            conv.notifica_inviata = None
            await db.commit()
            return

        meta = risultato.pop("_meta", {})

        logger.info(
            "ai_classificazione",
            extra={
                "conversazione_id": str(conversazione_id),
                "categoria": risultato.get("categoria"),
                "urgenza": risultato.get("urgenza"),
                "confidence": risultato.get("confidence"),
            },
        )

        # 5. Match condominio (se non già assegnato)
        condominio_id = conv.condominio_id
        if condominio_id is None:
            condominio_nome_ai = risultato.get("condominio_nome")
            condominio_id = await match_condominio(
                condominio_nome=condominio_nome_ai,
                numero_mittente=conv.numero_mittente,
                amministratore_id=conv.amministratore_id,
                db=db,
            )

        # 6. Aggiorna Conversazione con campi AI
        conv.categoria = risultato.get("categoria")
        conv.urgenza = risultato.get("urgenza")
        conv.area_fisica = risultato.get("area_fisica")
        conv.descrizione_sintetica = risultato.get("descrizione_sintetica", "")[:200]
        conv.richiede_intervento = risultato.get("richiede_intervento", False)
        conv.emergenza_flag = risultato.get("emergenza_flag", False)
        conv.ai_elaborato = True
        conv.errore_pipeline = None  # classificazione ok, azzera eventuali errori precedenti
        if condominio_id:
            conv.condominio_id = condominio_id

        await db.flush()

        # 7. Salva ai_log
        ai_log = AiLog(
            conversazione_id=conversazione_id,
            prompt_inviato=meta.get("prompt", ""),
            risposta_raw=meta.get("raw_response", ""),
            risposta_parsed=risultato,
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

        # 8. Notifica amministratore e/o professionista — traccia esito
        admin_result = await db.execute(
            select(Amministratore).where(Amministratore.id == conv.amministratore_id)
        )
        admin = admin_result.scalar_one_or_none()

        config_result = await db.execute(
            select(VapiConfig).where(VapiConfig.amministratore_id == conv.amministratore_id)
        )
        vapi_config = config_result.scalar_one_or_none()

        if conv.emergenza_flag:
            logger.warning(
                "emergenza_rilevata",
                extra={"conversazione_id": str(conversazione_id)},
            )

        admin_ok: bool | None = None
        prof_ok: bool | None = None

        if admin and vapi_config:
            admin_ok = await notifica_service.invia_notifica_admin(conv, admin, vapi_config, db)

        if conv.richiede_intervento and conv.categoria and conv.categoria != "altro":
            prof_ok = await notifica_service.invia_richiesta_intervento(conv, db)

        conv.notifica_admin_inviata = admin_ok
        conv.notifica_professionista_inviata = prof_ok

        # Aggregazione esito notifiche:
        # True = almeno una inviata con successo
        # False = almeno una fallita (e nessuna andata a buon fine)
        # None = nessuna notifica prevista
        if admin_ok is True or prof_ok is True:
            conv.notifica_inviata = True
        elif admin_ok is False or prof_ok is False:
            conv.notifica_inviata = False
        else:
            conv.notifica_inviata = None

        await db.commit()

        pipeline_elapsed_ms = int((time.monotonic() - pipeline_start) * 1000)
        logger.info(
            "pipeline_completata",
            extra={
                "conversazione_id": str(conversazione_id),
                "notifica_inviata": conv.notifica_inviata,
                "durata_totale_ms": pipeline_elapsed_ms,
                "ai_latenza_ms": meta.get("latenza_ms"),
            },
        )

    except Exception as e:
        logger.error(
            "pipeline_fallita",
            extra={
                "conversazione_id": str(conversazione_id),
                "errore": str(e),
            },
        )
        try:
            await db.rollback()
        except Exception:
            pass


async def riclassifica(conversazione_id: uuid.UUID, db: AsyncSession) -> None:
    """
    Ri-esegue solo la classificazione AI su una conversazione già esistente.
    Usato dall'endpoint /riprocessa per recuperare da un errore pipeline.

    - Aggiorna i campi AI (categoria, urgenza, descrizione, ecc.)
    - Azzera errore_pipeline se riesce
    - NON ri-invia SMS (Option A: l'admin ha già gestito manualmente)
    - NON modifica stato, professionista_id o assegnato_at
    Propaga eccezioni al chiamante (il router le gestisce con HTTP 500).
    """
    logger.info("riclassifica_avviata", extra={"conversazione_id": str(conversazione_id)})

    result = await db.execute(
        select(Conversazione).where(Conversazione.id == conversazione_id)
    )
    conv = result.scalar_one_or_none()
    if conv is None:
        raise ValueError("Conversazione non trovata")

    testo = conv.trascrizione or conv.testo_originale
    if not testo:
        raise ValueError("Nessun testo disponibile per la riclassificazione")

    testo_normalizzato = normalizza(testo)

    risultato = await ai_service.classifica(testo_normalizzato)
    meta = risultato.pop("_meta", {})

    # Aggiorna solo i campi AI — non tocca stato, professionista, assegnazioni
    conv.categoria = risultato.get("categoria")
    conv.urgenza = risultato.get("urgenza")
    conv.area_fisica = risultato.get("area_fisica")
    conv.descrizione_sintetica = risultato.get("descrizione_sintetica", "")[:200]
    conv.richiede_intervento = risultato.get("richiede_intervento", False)
    conv.emergenza_flag = risultato.get("emergenza_flag", False)
    conv.ai_elaborato = True
    conv.errore_pipeline = None  # classificazione riuscita

    await db.flush()

    # Salva nuovo ai_log
    ai_log = AiLog(
        conversazione_id=conversazione_id,
        tipo="riclassificazione",
        prompt_inviato=meta.get("prompt", ""),
        risposta_raw=meta.get("raw_response", ""),
        risposta_parsed=risultato,
        modello=meta.get("model", ""),
        tokens_input=meta.get("tokens_input"),
        tokens_output=meta.get("tokens_output"),
        costo_stimato_usd=meta.get("costo_stimato_usd"),
        latenza_ms=meta.get("latenza_ms"),
        successo=meta.get("successo", False),
        errore=meta.get("errore"),
    )
    db.add(ai_log)

    logger.info(
        "riclassifica_completata",
        extra={
            "conversazione_id": str(conversazione_id),
            "categoria": conv.categoria,
            "urgenza": str(conv.urgenza),
        },
    )
