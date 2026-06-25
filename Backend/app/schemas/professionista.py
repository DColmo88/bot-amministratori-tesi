import uuid
from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel

from app.models.conversazione import CategoriaEnum


class ProfessionistaCreate(BaseModel):
    nome: str
    categoria: CategoriaEnum
    telefono: str
    zona: Optional[str] = None
    note: Optional[str] = None
    condomini_ids: Optional[List[uuid.UUID]] = None


class ProfessionistaUpdate(BaseModel):
    nome: Optional[str] = None
    categoria: Optional[CategoriaEnum] = None
    telefono: Optional[str] = None
    zona: Optional[str] = None
    note: Optional[str] = None
    condomini_ids: Optional[List[uuid.UUID]] = None

class ProfessionistaOut(BaseModel):
    id: uuid.UUID
    amministratore_id: uuid.UUID
    nome: str
    categoria: CategoriaEnum
    telefono: str
    zona: Optional[str] = None
    note: Optional[str] = None
    condomini_ids: List[uuid.UUID] = []
    attivo: bool
    creato_at: datetime

    model_config = {"from_attributes": True}


class AttivoToggle(BaseModel):
    attivo: bool
