from fastapi import Request
from slowapi import Limiter


def get_client_ip(request: Request) -> str:
    """
    Estrae il reale IP del client tenendo conto del reverse proxy (Caddy in prod).
    Legge X-Forwarded-For se presente, altrimenti usa request.client.host.
    """
    forwarded_for = request.headers.get("X-Forwarded-For")
    if forwarded_for:
        return forwarded_for.split(",")[0].strip()
    if request.client:
        return request.client.host
    return "unknown"


limiter = Limiter(key_func=get_client_ip)
