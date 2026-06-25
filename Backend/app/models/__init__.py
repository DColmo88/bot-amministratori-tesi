from app.models.amministratore import Amministratore
from app.models.condominio import Condominio
from app.models.conversazione import (
    Conversazione,
    CategoriaEnum,
    UrgenzaEnum,
    AreaFisicaEnum,
    StatoEnum,
    CanaleEnum,
)
from app.models.professionista import Professionista
from app.models.ai_log import AiLog
from app.models.vapi_config import VapiConfig
from app.models.condominio_professionista import condominio_professionista

__all__ = [
    "Amministratore",
    "Condominio",
    "Conversazione",
    "CategoriaEnum",
    "UrgenzaEnum",
    "AreaFisicaEnum",
    "StatoEnum",
    "CanaleEnum",
    "Professionista",
    "AiLog",
    "VapiConfig",
    "condominio_professionista",
]
