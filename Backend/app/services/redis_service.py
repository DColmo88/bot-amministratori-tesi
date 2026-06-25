"""
Gestione blacklist JWT tramite Redis.

Quando un admin fa logout, il JTI (JWT ID) del suo token viene salvato
in Redis con TTL pari al tempo residuo di validità del token stesso.
Ad ogni richiesta autenticata, get_current_user() verifica che il JTI
non sia in blacklist.

Se Redis è irraggiungibile, si fa fail-open (le richieste passano) con
log CRITICAL — l'alternativa fail-closed bloccherebbe tutti gli utenti
loggati anche se non hanno fatto logout.
"""

import logging
from typing import Optional

import redis.asyncio as aioredis

from app.config import settings

logger = logging.getLogger(__name__)

_redis: Optional[aioredis.Redis] = None


def get_redis() -> aioredis.Redis:
    """Restituisce il client Redis (singleton lazy)."""
    global _redis
    if _redis is None:
        _redis = aioredis.from_url(settings.REDIS_URL, decode_responses=True)
    return _redis


async def aggiungi_token_blacklist(jti: str, ttl_seconds: int) -> None:
    """
    Aggiunge un JTI alla blacklist con scadenza automatica.
    Se Redis non è raggiungibile, logga CRITICAL ma non solleva eccezione.
    """
    try:
        client = get_redis()
        await client.setex(f"bl:{jti}", ttl_seconds, "1")
    except Exception as exc:
        logger.critical(
            "redis_blacklist_write_failed",
            extra={"jti": jti, "errore": str(exc)},
        )


async def token_in_blacklist(jti: str) -> bool:
    """
    Controlla se un JTI è nella blacklist.
    Se Redis non è raggiungibile, logga CRITICAL e restituisce False (fail-open).
    """
    try:
        client = get_redis()
        result = await client.exists(f"bl:{jti}")
        return bool(result)
    except Exception as exc:
        logger.critical(
            "redis_blacklist_read_failed",
            extra={"jti": jti, "errore": str(exc)},
        )
        return False
