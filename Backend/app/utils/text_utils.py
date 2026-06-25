import re
import uuid
import logging
from typing import Optional

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from rapidfuzz import fuzz

from app.models.condominio import Condominio
from app.models.conversazione import Conversazione

logger = logging.getLogger(__name__)


def normalizza_numero_mittente(numero: str) -> str:
    """
    Corregge il prefisso paese di un numero ricevuto da Vapi.
    Vapi usa +1 come paese di default quando il trunk SIP non include il prefisso.
    Se VAPI_DEFAULT_COUNTRY_CODE è impostato (es. "39"), sostituisce +1 con +{code}.
    """
    from app.config import settings
    code = settings.VAPI_DEFAULT_COUNTRY_CODE.strip()
    if not code or not numero:
        return numero
    if numero.startswith(f"+{code}"):
        return numero  # già corretto
    if numero.startswith("+1"):
        return f"+{code}{numero[2:]}"
    return numero


def normalizza(testo: str) -> str:
    """Normalizza il testo: lowercase, rimuove spazi multipli, strip."""
    testo = testo.lower().strip()
    testo = re.sub(r"\s+", " ", testo)
    return testo


async def match_condominio(
    condominio_nome: Optional[str],
    numero_mittente: Optional[str],
    amministratore_id: uuid.UUID,
    db: AsyncSession,
) -> Optional[uuid.UUID]:
    """
    Tenta di identificare il condominio:
    1. Se condominio_nome fornito → fuzzy match su condomini attivi (soglia >= 80)
    2. Altrimenti → cerca ultima conversazione con stesso numero_mittente e condominio_id
    3. Se ancora None → restituisce None
    """
    # 1. Fuzzy match sul nome se fornito
    if condominio_nome:
        result = await db.execute(
            select(Condominio).where(
                Condominio.amministratore_id == amministratore_id,
                Condominio.attivo == True,  # noqa: E712
            )
        )
        condomini = result.scalars().all()

        best_score = 0.0
        best_id: Optional[uuid.UUID] = None
        nome_normalizzato = normalizza(condominio_nome)

        for cond in condomini:
            # token_set_ratio gestisce parole parziali, ordine diverso e articoli extra
            # (es. "rossi" trova "Condominio Rossi", "via roma 10" trova "Condominio Via Roma 10")
            score_nome = fuzz.token_set_ratio(nome_normalizzato, normalizza(cond.nome))
            score_indirizzo = fuzz.token_set_ratio(nome_normalizzato, normalizza(cond.indirizzo)) if cond.indirizzo else 0
            score = max(score_nome, score_indirizzo)
            if score > best_score:
                best_score = score
                best_id = cond.id

        if best_score >= 80 and best_id is not None:
            logger.info(
                "Condominio matched",
                extra={
                    "condominio_nome": condominio_nome,
                    "match_score": best_score,
                    "condominio_id": str(best_id),
                },
            )
            return best_id
        else:
            logger.info(
                "No condominio match found (best score below threshold)",
                extra={
                    "condominio_nome": condominio_nome,
                    "best_score": best_score,
                },
            )

    # 2. Fallback: ultima conversazione con stesso numero_mittente (solo se disponibile)
    if not numero_mittente:
        return None

    result = await db.execute(
        select(Conversazione)
        .where(
            Conversazione.amministratore_id == amministratore_id,
            Conversazione.numero_mittente == numero_mittente,
            Conversazione.condominio_id.isnot(None),
        )
        .order_by(Conversazione.creato_at.desc())
        .limit(1)
    )
    prev_conv = result.scalar_one_or_none()
    if prev_conv:
        logger.info(
            "Condominio matched via previous conversation",
            extra={"condominio_id": str(prev_conv.condominio_id)},
        )
        return prev_conv.condominio_id

    # 3. Nessun match
    return None
