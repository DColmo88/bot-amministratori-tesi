import logging

from telnyx import AsyncTelnyx

from app.config import settings

logger = logging.getLogger(__name__)

_client = AsyncTelnyx(api_key=settings.TELNYX_API_KEY)


def _normalizza_numero_e164(numero: str) -> str:
    """Porta un numero in formato E.164 (+prefisso...). Usa VAPI_DEFAULT_COUNTRY_CODE come fallback."""
    import re
    numero = numero.strip()
    if numero.startswith("whatsapp:"):
        numero = numero.replace("whatsapp:", "").strip()
    # Rimuove tutti gli spazi, trattini e parentesi interni (es. "+39 333 123" → "+39333123")
    numero = re.sub(r"[\s\-().]+", "", numero)
    if numero.startswith("+"):
        return numero
    if numero.startswith("00"):
        return "+" + numero[2:]
    code = settings.VAPI_DEFAULT_COUNTRY_CODE.strip() or "39"
    return f"+{code}{numero}"


async def invia_sms(to: str, body: str) -> bool:
    """Invia un SMS tramite Telnyx. Restituisce True se OK."""
    try:
        to = _normalizza_numero_e164(to)

        message = await _client.messages.send(
            from_=settings.TELNYX_SMS_NUMBER,
            to=to,
            text=body,
            messaging_profile_id=settings.TELNYX_MESSAGING_PROFILE_ID,
        )
        logger.info(
            "SMS sent",
            extra={"to": to, "id": message.data.id if message.data else None},
        )
        return True
    except Exception as e:
        logger.error(
            "Failed to send SMS",
            extra={"to": to, "errore": str(e)},
        )
        return False
