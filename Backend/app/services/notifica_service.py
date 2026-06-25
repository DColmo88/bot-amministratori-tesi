import logging
import unicodedata

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models.amministratore import Amministratore
from app.models.conversazione import Conversazione, StatoEnum, UrgenzaEnum
from app.models.vapi_config import VapiConfig, NotificaLivelloEnum
from app.services import telnyx_service


def _to_ascii(s: str) -> str:
    """Converte una stringa in ASCII puro (GSM-7 safe) tramite NFKD normalization."""
    return unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode('ascii')

# Urgenze in ordine crescente di gravità
_URGENZA_RANK = {
    UrgenzaEnum.bassa: 1,
    UrgenzaEnum.media: 2,
    UrgenzaEnum.alta: 3,
    UrgenzaEnum.emergenza: 4,
}

def _deve_notificare_admin(urgenza, livello: NotificaLivelloEnum) -> bool:
    """Restituisce True se il livello di urgenza supera la soglia configurata."""
    if livello == NotificaLivelloEnum.disabilitato:
        return False
    rank = _URGENZA_RANK.get(urgenza) or _URGENZA_RANK.get(UrgenzaEnum(str(urgenza)), 0)
    if livello == NotificaLivelloEnum.solo_emergenze:
        return rank >= 4
    if livello == NotificaLivelloEnum.alta_e_emergenze:
        return rank >= 3
    # tutte
    return rank >= 1

logger = logging.getLogger(__name__)


async def invia_notifica_admin(
    conversazione: Conversazione,
    amministratore: Amministratore,
    vapi_config: VapiConfig,
    db: AsyncSession,
) -> bool | None:
    """
    Invia una notifica SMS all'amministratore se la configurazione lo prevede.
    Gestisce tutti i livelli di urgenza (non solo le emergenze).
    NON propaga eccezioni.
    Restituisce: True = SMS inviato, False = SMS fallito, None = saltato (soglia non raggiunta)
    """
    try:
        livello = vapi_config.notifica_admin_livello
        if not _deve_notificare_admin(conversazione.urgenza, livello):
            logger.info(
                "notifica_admin_saltata",
                extra={
                    "conversazione_id": str(conversazione.id),
                    "urgenza": str(conversazione.urgenza),
                    "livello_configurato": str(livello),
                },
            )
            return None

        numero_da_chiamare = vapi_config.numero_emergenze or amministratore.telefono
        if not numero_da_chiamare:
            logger.error(
                "notifica_admin_fallita",
                extra={
                    "conversazione_id": str(conversazione.id),
                    "motivo": "Nessun numero di telefono disponibile",
                },
            )
            return False

        # Determina nome condominio
        condominio_nome = "Non identificato"
        if conversazione.condominio_id:
            from app.models.condominio import Condominio
            result = await db.execute(
                select(Condominio).where(Condominio.id == conversazione.condominio_id)
            )
            condominio = result.scalar_one_or_none()
            if condominio:
                condominio_nome = condominio.nome

        desc = _to_ascii((conversazione.descrizione_sintetica or "Non specificata")[:120])
        cond_nome = _to_ascii(condominio_nome[:40])
        numero = conversazione.numero_mittente or "N/D"
        urgenza_str = str(conversazione.urgenza or "").upper()

        # Prefisso in base all'urgenza
        if conversazione.urgenza == UrgenzaEnum.emergenza or str(conversazione.urgenza) == "emergenza":
            prefisso = "EMERGENZA"
        elif conversazione.urgenza == UrgenzaEnum.alta or str(conversazione.urgenza) == "alta":
            prefisso = "URGENZA ALTA"
        elif conversazione.urgenza == UrgenzaEnum.media or str(conversazione.urgenza) == "media":
            prefisso = "SEGNALAZIONE MEDIA"
        else:
            prefisso = "SEGNALAZIONE"

        messaggio = (
            f"{prefisso} - {cond_nome}\n"
            f"Chiamante: {numero}\n"
            f"Problema: {desc}"
        )

        logger.info(
            "notifica_admin_tentativo",
            extra={
                "conversazione_id": str(conversazione.id),
                "numero": numero_da_chiamare,
                "urgenza": urgenza_str,
            },
        )
        ok = await telnyx_service.invia_sms(numero_da_chiamare, messaggio)

        if ok:
            logger.info(
                "notifica_admin_inviata",
                extra={"conversazione_id": str(conversazione.id), "numero": numero_da_chiamare},
            )
            return True
        else:
            logger.error(
                "notifica_admin_fallita",
                extra={"conversazione_id": str(conversazione.id), "numero": numero_da_chiamare},
            )
            return False

    except Exception as e:
        logger.error(
            "notifica_admin_fallita",
            extra={"conversazione_id": str(conversazione.id), "errore": str(e)},
        )
        return False


async def invia_richiesta_intervento(
    conversazione: Conversazione,
    db: AsyncSession,
) -> bool | None:
    """
    Invia una notifica al professionista indicato (se trovata una corrispondenza).
    Restituisce: True = SMS inviato, False = SMS fallito, None = saltato (no professionista)
    """
    try:
        if not conversazione.condominio_id or not conversazione.categoria:
            return

        from app.models.condominio import Condominio
        from app.models.professionista import Professionista

        # Cerchiamo tutti i professionisti attivi legati a questo condominio con questa categoria
        result = await db.execute(
            select(Professionista)
            .join(Professionista.condomini)
            .where(
                Condominio.id == conversazione.condominio_id,
                Professionista.categoria == conversazione.categoria,
                Professionista.attivo == True
            )
        )
        candidati = result.scalars().all()

        if not candidati:
            logger.warning(
                "notifica_professionista_saltata",
                extra={
                    "conversazione_id": str(conversazione.id),
                    "motivo": "Nessun professionista adatto trovato per il condominio",
                },
            )
            return None

        professionista = None
        trascrizione = (conversazione.trascrizione or "").lower()
        testo_originale = (conversazione.testo_originale or "").lower()
        testo_completo = f"{trascrizione} {testo_originale}"

        # 1. Cerchiamo se un professionista candidato è esplicitamente menzionato nella conversazione
        for p in candidati:
            nome_lower = p.nome.lower()
            # Match esatto dell'intera stringa del nome
            if nome_lower in testo_completo:
                professionista = p
                logger.info("professionista_menzionato_match_esatto", extra={"nome": p.nome})
                break
            
            # Match parziale sulle parole lunghe almeno 4 caratteri (es. "Rossi" o "Idraulica")
            parole = [w for w in nome_lower.split() if len(w) >= 4]
            if any(w in testo_completo for w in parole):
                professionista = p
                logger.info("professionista_menzionato_match_parziale", extra={"nome": p.nome})
                break

        # 2. Se nessuno è stato menzionato (o non l'abbiamo intercettato), prendiamo il primo coerente
        if not professionista:
            professionista = candidati[0]

        if not professionista.telefono:
            logger.warning(
                "notifica_professionista_saltata",
                extra={
                    "conversazione_id": str(conversazione.id),
                    "motivo": "Il professionista trovato non ha un telefono",
                },
            )
            return None

        # Raccogliamo info sul condominio
        cond_res = await db.execute(
            select(Condominio).where(Condominio.id == conversazione.condominio_id)
        )
        condominio = cond_res.scalar_one_or_none()
        condominio_nome = condominio.nome if condominio else "Sconosciuto"

        desc = _to_ascii((conversazione.descrizione_sintetica or "Non specificata")[:120])
        cond_nome = _to_ascii(condominio_nome[:40])
        categoria = _to_ascii(str(conversazione.categoria or "").capitalize())
        numero = conversazione.numero_mittente or "N/D"

        messaggio = (
            f"CondoAdmin - Richiesta Intervento\n"
            f"Condominio: {cond_nome}\n"
            f"Categoria: {categoria}\n"
            f"Problema: {desc}\n"
            f"Contatta inquilino: {numero}"
        )

        logger.info(
            "notifica_professionista_tentativo",
            extra={
                "conversazione_id": str(conversazione.id),
                "professionista_id": str(professionista.id),
                "numero": professionista.telefono,
            },
        )
        
        ok = await telnyx_service.invia_sms(professionista.telefono, messaggio)

        if ok:
            logger.info("notifica_professionista_inviata", extra={"conversazione_id": str(conversazione.id)})

            # Assegniamo automaticamente la conversazione al professionista contattato
            from datetime import datetime, timezone
            conversazione.professionista_id = professionista.id
            conversazione.stato = StatoEnum.assegnato
            conversazione.assegnato_at = datetime.now(timezone.utc)
            return True

        else:
            logger.error("notifica_professionista_fallita", extra={"conversazione_id": str(conversazione.id)})
            return False

    except Exception as e:
        logger.error(
            "notifica_professionista_fallita",
            extra={
                "conversazione_id": str(conversazione.id),
                "errore": str(e),
            },
        )
        return False
