#!/usr/bin/env python3
"""
Genera un link JWT di invito per un nuovo amministratore.

Uso (sul VPS dentro il container backend):
  sudo docker compose -f docker-compose.prod.yml exec backend bash -c \
      'PYTHONPATH=/app python /app/scripts/genera_invite.py --vapi-assistant-id vapi-xxxx --days 30'

Prerequisiti: INVITE_SECRET deve essere configurato nel .env
"""
import argparse
import sys
import time

from jose import jwt

from app.config import settings

FRONTEND_URL = "https://bot-amministratori-condominio.vercel.app"


def main():
    parser = argparse.ArgumentParser(description="Genera link di invito JWT")
    parser.add_argument(
        "--vapi-assistant-id",
        required=True,
        help="ID dell'assistant Vapi pre-creato a cui associare il nuovo amministratore.",
    )
    parser.add_argument(
        "--days",
        type=int,
        default=30,
        help="Giorni di validità del link (default: 30)",
    )
    args = parser.parse_args()

    if not settings.INVITE_SECRET:
        print("ERRORE: INVITE_SECRET non configurato nel .env", file=sys.stderr)
        print("Imposta INVITE_SECRET nel .env.prod e riavvia il container.", file=sys.stderr)
        sys.exit(1)

    payload = {
        "exp": int(time.time()) + args.days * 86400,
        "vapi_assistant_id": args.vapi_assistant_id,
    }

    token = jwt.encode(payload, settings.INVITE_SECRET, algorithm="HS256")
    link = f"{FRONTEND_URL}/register?invite={token}"

    print(f"\nLink di invito per assistant Vapi '{args.vapi_assistant_id}' ({args.days} giorni di validità):")
    print(f"\n  {link}\n")


if __name__ == "__main__":
    main()
