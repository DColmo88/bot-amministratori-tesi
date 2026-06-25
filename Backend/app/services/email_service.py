import logging
import httpx
from app.config import settings

logger = logging.getLogger(__name__)

RESEND_API_URL = "https://api.resend.com/emails"


async def invia_email_reset_password(destinatario: str, nome: str, reset_url: str) -> bool:
    """Invia l'email di reset password tramite Resend. Restituisce True se OK."""
    if not settings.RESEND_API_KEY:
        logger.warning("email_reset_saltata", extra={"motivo": "RESEND_API_KEY non configurata"})
        return False

    html = f"""
<!DOCTYPE html>
<html lang="it">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f4f6f8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6f8;padding:40px 16px;">
    <tr><td align="center">
      <table width="100%" style="max-width:480px;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08);">
        <tr>
          <td style="background:#2563EB;padding:28px 32px;text-align:center;">
            <span style="font-size:22px;font-weight:700;color:#ffffff;letter-spacing:-0.5px;">CondoAdmin</span>
          </td>
        </tr>
        <tr>
          <td style="padding:32px;">
            <p style="margin:0 0 8px;font-size:18px;font-weight:600;color:#111827;">Ciao {nome},</p>
            <p style="margin:0 0 24px;font-size:14px;color:#6b7280;line-height:1.6;">
              Abbiamo ricevuto una richiesta di reimpostazione della password per il tuo account CondoAdmin.
              Clicca il pulsante qui sotto per scegliere una nuova password.
            </p>
            <div style="text-align:center;margin:0 0 24px;">
              <a href="{reset_url}" style="display:inline-block;background:#2563EB;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;padding:12px 28px;border-radius:8px;">
                Reimposta password
              </a>
            </div>
            <p style="margin:0 0 8px;font-size:13px;color:#9ca3af;line-height:1.6;">
              Il link è valido per <strong>1 ora</strong>. Se non hai richiesto il reset della password, puoi ignorare questa email — il tuo account è al sicuro.
            </p>
            <hr style="border:none;border-top:1px solid #f3f4f6;margin:24px 0;">
            <p style="margin:0;font-size:12px;color:#d1d5db;text-align:center;">
              Se il pulsante non funziona, copia e incolla questo link nel browser:<br>
              <span style="color:#2563EB;word-break:break-all;">{reset_url}</span>
            </p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>"""

    try:
        async with httpx.AsyncClient() as client:
            response = await client.post(
                RESEND_API_URL,
                headers={
                    "Authorization": f"Bearer {settings.RESEND_API_KEY}",
                    "Content-Type": "application/json",
                },
                json={
                    "from": settings.RESEND_FROM_EMAIL,
                    "to": [destinatario],
                    "subject": "Reimposta la tua password — CondoAdmin",
                    "html": html,
                },
                timeout=10,
            )
            response.raise_for_status()
            logger.info("email_reset_inviata", extra={"to": destinatario})
            return True
    except Exception as e:
        logger.error("email_reset_fallita", extra={"to": destinatario, "errore": str(e)})
        return False
