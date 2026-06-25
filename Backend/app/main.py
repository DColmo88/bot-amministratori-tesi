import logging
import logging.handlers
import os
import sys
from datetime import datetime, timezone

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

from app.core.limiter import limiter
from pythonjsonlogger import jsonlogger
from sqlalchemy import text

from app.config import settings
from app.database import engine
from app.routers import (
    auth,
    webhook_vapi,
    vapi_sync,
    conversazioni,
    condomini,
    professionisti,
    amministratori,
)

# ─── Logging setup (JSON su stdout) ───

_json_formatter = jsonlogger.JsonFormatter(
    "%(asctime)s %(levelname)s %(name)s %(message)s",
    rename_fields={"levelname": "level", "asctime": "timestamp"},
    datefmt="%Y-%m-%dT%H:%M:%S%z",
)

stdout_handler = logging.StreamHandler(sys.stdout)
stdout_handler.setFormatter(_json_formatter)

handlers: list[logging.Handler] = [stdout_handler]

# In ambienti non-production: salva i log anche su file (utile per staging/dev)
if settings.ENVIRONMENT != "production":
    _log_dir = os.path.join(os.path.dirname(__file__), "..", "logs")
    os.makedirs(_log_dir, exist_ok=True)
    _log_path = os.path.join(_log_dir, "app.log")
    file_handler = logging.handlers.RotatingFileHandler(
        _log_path,
        maxBytes=10 * 1024 * 1024,  # 10 MB per file
        backupCount=5,
        encoding="utf-8",
    )
    file_handler.setFormatter(_json_formatter)
    handlers.append(file_handler)

root_logger = logging.getLogger()
root_logger.setLevel(logging.INFO)
root_logger.handlers = handlers

logger = logging.getLogger(__name__)

# ─── FastAPI app ───

app = FastAPI(
    title="Bot AI Amministratori di Condominio",
    description="Backend API per la gestione delle segnalazioni condominiali tramite telefono",
    version="1.0.0",
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# CORS — origini esplicite; in dev si può aggiungere http://localhost:5173 via CORS_ORIGINS
_cors_origins = [o.strip() for o in settings.CORS_ORIGINS.split(",") if o.strip()]
if not _cors_origins:
    # Fallback: consenti solo l'origine derivata da BASE_URL (prod)
    _cors_origins = [settings.BASE_URL.rstrip("/")]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

# ─── Routers ───

app.include_router(auth.router)
app.include_router(webhook_vapi.router)
app.include_router(vapi_sync.router)
app.include_router(conversazioni.router)
app.include_router(condomini.router)
app.include_router(professionisti.router)
app.include_router(amministratori.router)


# ─── Global exception handler ───

@app.exception_handler(Exception)
async def generic_handler(request: Request, exc: Exception):
    logger.error(
        "Errore interno non gestito",
        extra={"path": str(request.url), "errore": str(exc)},
        exc_info=True,
    )
    return JSONResponse(
        status_code=500,
        content={"error": "Errore interno del server"},
    )


# ─── Health check ───

@app.get("/health", tags=["health"])
async def health():
    db_status = "ok"
    try:
        async with engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
    except Exception:
        db_status = "error"

    return {
        "status": "ok" if db_status == "ok" else "degraded",
        "db": db_status,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
