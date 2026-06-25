from app.schemas.auth import LoginRequest, TokenResponse, PasswordChange
from app.schemas.amministratore import AmministratoreOut, AmministratoreUpdate
from app.schemas.condominio import CondominioCreate, CondominioUpdate, CondominioOut
from app.schemas.conversazione import (
    ConversazioneOut,
    ConversazioneListResponse,
    StatoUpdate,
    AssegnaProfessionista,
)
from app.schemas.professionista import (
    ProfessionistaCreate,
    ProfessionistaUpdate,
    ProfessionistaOut,
    AttivoToggle,
)
from app.schemas.vapi_config import VapiConfigOut, VapiConfigUpdate

__all__ = [
    "LoginRequest",
    "TokenResponse",
    "PasswordChange",
    "AmministratoreOut",
    "AmministratoreUpdate",
    "CondominioCreate",
    "CondominioUpdate",
    "CondominioOut",
    "ConversazioneOut",
    "ConversazioneListResponse",
    "StatoUpdate",
    "AssegnaProfessionista",
    "ProfessionistaCreate",
    "ProfessionistaUpdate",
    "ProfessionistaOut",
    "AttivoToggle",
    "VapiConfigOut",
    "VapiConfigUpdate",
]
