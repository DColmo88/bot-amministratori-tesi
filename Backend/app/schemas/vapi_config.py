import uuid
from datetime import datetime
from typing import Optional
from pydantic import BaseModel

from app.models.vapi_config import NotificaLivelloEnum


class VapiConfigOut(BaseModel):
    id: uuid.UUID
    amministratore_id: uuid.UUID
    vapi_assistant_id: Optional[str] = None
    vapi_phone_number: Optional[str] = None
    system_prompt: str
    numero_emergenze: Optional[str] = None
    model: str
    first_message: str
    end_call_message: str
    notifica_admin_livello: NotificaLivelloEnum
    aggiornato_at: Optional[datetime] = None
    creato_at: datetime

    model_config = {"from_attributes": True}


class VapiConfigUpdate(BaseModel):
    system_prompt: Optional[str] = None
    numero_emergenze: Optional[str] = None
    model: Optional[str] = None
    first_message: Optional[str] = None
    end_call_message: Optional[str] = None
    notifica_admin_livello: Optional[NotificaLivelloEnum] = None
