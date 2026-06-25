import uuid
from datetime import datetime
from typing import Optional
from pydantic import BaseModel


class AmministratoreOut(BaseModel):
    id: uuid.UUID
    nome: str
    email: str
    telefono: Optional[str] = None
    nome_studio: Optional[str] = None
    vapi_configurato: bool = False
    onboarding_completato: bool = False
    creato_at: datetime

    model_config = {"from_attributes": True}


class AmministratoreUpdate(BaseModel):
    nome: Optional[str] = None
    telefono: Optional[str] = None
    nome_studio: Optional[str] = None
