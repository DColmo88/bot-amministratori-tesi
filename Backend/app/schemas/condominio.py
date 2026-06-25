import uuid
from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel


class CondominioCreate(BaseModel):
    nome: str
    indirizzo: str
    dotazioni_presenti: Optional[str] = None
    contatti_professionisti: Optional[str] = None
    regolamento_sintetico: Optional[str] = None
    prossima_assemblea: Optional[str] = None
    info_aggiuntive: Optional[str] = None
    note: Optional[str] = None
    professionisti_ids: Optional[List[uuid.UUID]] = None


class CondominioUpdate(BaseModel):
    nome: Optional[str] = None
    indirizzo: Optional[str] = None
    dotazioni_presenti: Optional[str] = None
    contatti_professionisti: Optional[str] = None
    regolamento_sintetico: Optional[str] = None
    prossima_assemblea: Optional[str] = None
    info_aggiuntive: Optional[str] = None
    note: Optional[str] = None
    professionisti_ids: Optional[List[uuid.UUID]] = None


class CondominioExtraction(BaseModel):
    nome: Optional[str] = None
    indirizzo: Optional[str] = None
    dotazioni_presenti: Optional[str] = None
    contatti_professionisti: Optional[str] = None
    regolamento_sintetico: Optional[str] = None
    prossima_assemblea: Optional[str] = None
    info_aggiuntive: Optional[str] = None


class CondominioOut(BaseModel):
    id: uuid.UUID
    amministratore_id: uuid.UUID
    nome: str
    indirizzo: str
    dotazioni_presenti: Optional[str] = None
    contatti_professionisti: Optional[str] = None
    regolamento_sintetico: Optional[str] = None
    prossima_assemblea: Optional[str] = None
    info_aggiuntive: Optional[str] = None
    note: Optional[str] = None
    professionisti_ids: List[uuid.UUID] = []
    attivo: bool
    creato_at: datetime

    model_config = {"from_attributes": True}
